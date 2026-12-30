import React, { useEffect, useRef, useState } from "react";

const API = "http://localhost:5000";
const FLAG = "conexa_locked";
const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "").replace(/\/api$/i, "");

async function api(path, body) {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

const box = { padding: 10, borderRadius: 8, color: "#000", background: "#fff" };
const main = { padding: 10, borderRadius: 8, background: "#6366f1", color: "#fff" };

function Recovery({ onDone, onCancel }) {
  const [form, setForm] = useState({});
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const input = (name, placeholder, type = "text", required = true) => (
    <input key={name} type={type} placeholder={placeholder} aria-label={placeholder} required={required}
      value={form[name] || ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} style={box} />
  );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (!sent) {
        await api("/api/account/pin-code", { email: form.email, phone: form.phone, password: form.password });
        setSent(true);
        setMessage("We sent a code to your email");
      } else {
        await api("/api/account/pin-reset", { code: form.code, pin: form.pin });
        onDone();
      }
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12, textAlign: "center", width: 280 }}>
      <h2>Reset your PIN</h2>
      {sent
        ? [input("code", "6-digit code"), input("pin", "New PIN", "password")]
        : [input("email", "Account email", "email"), input("phone", "Phone (if added)", "tel", false),
           input("password", "Account password", "password")]}
      <button type="submit" disabled={busy} style={main}>{sent ? "Save new PIN" : "Send code"}</button>
      <p role="status">{message}</p>
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}


  const [locked, setLocked] = useState(() => Boolean(getToken()) && localStorage.getItem(FLAG) === "on");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [recover, setRecover] = useState(false);
  const page = useRef(null);
  const config = useRef({ idleMs: 0 });

  const lock = () => { localStorage.setItem(FLAG, "on"); setLocked(true); };

  useEffect(() => {
    let lastActive = Date.now();
    let first = true;
    const load = async () => {
      if (!getToken()) return;
      try {
        const [{ values }, { hasPin }] = await Promise.all([api("/api/settings"), api("/api/settings/pin")]);
        const enabled = hasPin && values.security_enable_app_lock;
        const minutes = parseInt(values.security_lock_after || "1", 10);
        config.current.idleMs = enabled && values.security_automatic_app_locking ? minutes * 60000 : 0;
        if (first && enabled) lock();
        first = false;
      } catch { /* server not reachable: keep the current state */ }
    };
    const active = () => { lastActive = Date.now(); };
    const events = ["pointerdown", "keydown", "pointermove"];
    events.forEach((e) => window.addEventListener(e, active));
    const openRecovery = () => setRecover(true);
    window.addEventListener("conexa-lock", lock);
    window.addEventListener("conexa-recover", openRecovery);
    load();
    const reload = setInterval(load, 30000);
    const idle = setInterval(() => {
      const { idleMs } = config.current;
      if (idleMs && getToken() && Date.now() - lastActive > idleMs) lock();
    }, 5000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, active));
      window.removeEventListener("conexa-lock", lock);
      window.removeEventListener("conexa-recover", openRecovery);
      clearInterval(reload);
      clearInterval(idle);
    };
  }, []);

  useEffect(() => { page.current?.toggleAttribute("inert", locked || recover); }, [locked, recover]);

  const release = () => { localStorage.removeItem(FLAG); setLocked(false); setRecover(false); setPin(""); setError(""); };

  const unlock = async (e) => {
    e.preventDefault();
    try { await api("/api/settings/pin/verify", { pin }); release(); }
    catch (err) { setError(err.message); setPin(""); }
  };

  const logOut = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("conexa_token");
    localStorage.removeItem(FLAG);
    window.location.reload();
  };

 function Recovery({ onDone, onCancel }) {
  const [form, setForm] = useState({ channel: "email" });
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const input = (name, placeholder, type = "text", required = true) => (
    <input key={name} type={type} placeholder={placeholder} aria-label={placeholder} required={required}
      value={form[name] || ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} style={box} />
  );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (!sent) {
        await api("/api/account/pin-code", form);
        setSent(true);
        setMessage(form.channel === "sms" ? "We sent a code to your phone" : "We sent a code to your email");
      } else {
        await api("/api/account/pin-reset", { code: form.code, pin: form.pin });
        onDone();
      }
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12, textAlign: "center", width: 280 }}>
      <h2>Reset your PIN</h2>
      {sent
        ? [input("code", "6-digit code"), input("pin", "New PIN", "password")]
        : [input("email", "Account email", "email"), input("phone", "Phone number", "tel", false),
           input("password", "Account password", "password"),
           <select key="channel" aria-label="Send code by" value={form.channel} style={box}
             onChange={(e) => setForm({ ...form, channel: e.target.value })}>
             <option value="email">Send code to my email</option>
             <option value="sms">Send code to my phone</option>
           </select>]}
      <button type="submit" disabled={busy} style={main}>{sent ? "Save new PIN" : "Send code"}</button>
      <p role="status">{message}</p>
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}