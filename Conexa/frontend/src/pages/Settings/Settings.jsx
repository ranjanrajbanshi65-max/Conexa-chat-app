import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { SECTIONS, DEFAULTS } from "./settingsConfig";
import { applyAppearance, readCache, CACHE_KEY } from "./appearance";
import { ACTIONS, ActionDialog } from "./actions";

const API = "http://localhost:5000";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function api(path, method = "GET", body) {
  const token = localStorage.getItem("token") || localStorage.getItem("conexa_token");
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed: ${res.status}`);
  return data;
}

function Control({ item, value, onChange, onOpen }) {
  const props = { "aria-label": item.label };
  if (item.type === "action" && ACTIONS[item.key])
    return <button className="cx-btn" onClick={() => onOpen(item)}>Open</button>;
  if (item.type === "action")
    return <button className="cx-btn" disabled title="Not built yet">Coming soon</button>;
  if (item.type === "toggle")
    return <input {...props} type="checkbox" role="switch" className="cx-toggle" checked={value}
      onChange={(e) => onChange(e.target.checked)} />;
  if (item.type === "select")
    return <select {...props} value={value} onChange={(e) => onChange(e.target.value)}>
      {item.options.map((o) => <option key={o}>{o}</option>)}
    </select>;
  if (item.type === "days") {
    const picked = value ? value.split(",") : [];
    const flip = (d) => onChange(DAYS.filter((x) => (x === d ? !picked.includes(d) : picked.includes(x))).join(","));
    return <div className="cx-days">{DAYS.map((d) =>
      <button key={d} type="button" aria-pressed={picked.includes(d)} className="cx-btn" onClick={() => flip(d)}>{d}</button>)}
    </div>;
  }
  return <input {...props} type={item.type} value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} />;
}

export default function Settings() {
  const { user } = useAuth();
  const [active, setActive] = useState(SECTIONS[0].id);
  const [query, setQuery] = useState("");
  const [values, setValues] = useState(readCache);
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null);
  const [accounts, setAccounts] = useState(user?.connectedAccounts || []);
  const [form, setForm] = useState({ provider: "instagram", name: "", username: "" });
  const pending = useRef({});
  const timer = useRef(null);

  const flush = async () => {
    clearTimeout(timer.current);
    const changes = pending.current;
    if (!Object.keys(changes).length) return;
    pending.current = {};
    try {
      await api("/api/settings", "PATCH", { changes });
      setStatus("");
    } catch (err) {
      pending.current = { ...changes, ...pending.current };
      setStatus(`Not saved: ${err.message}. It will retry on your next change.`);
    }
  };

  useEffect(() => {
    api("/api/settings")
      .then((data) => setValues((now) => ({ ...now, ...data.values, ...pending.current })))
      .catch(() => setStatus("Could not load from the server. Showing this device's copy."));
    return () => { flush(); };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(values)); } catch {}
    if (values.appearance_instant_theme_switching) applyAppearance(values);
  }, [values]);

  const change = (key, value) => {
    setValues((now) => ({ ...now, [key]: value }));
    const local = key === "appearance_theme" && !values.appearance_save_theme_preference_in_database;
    if (local) return;
    pending.current[key] = value;
    setStatus("");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };

  const linkAccount = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/api/accounts/link", "POST", { ...form, providerAccountId: `${form.provider}_${Date.now()}` });
      setAccounts(data.connectedAccounts);
      setForm({ ...form, name: "", username: "" });
    } catch { setStatus("Could not add the account."); }
  };

  const unlink = async (id) => {
    try { setAccounts((await api(`/api/accounts/unlink/${id}`, "DELETE")).connectedAccounts); }
    catch { setStatus("Could not remove the account."); }
  };

  const q = query.trim().toLowerCase();
  const shown = q
    ? SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => `${s.title} ${i.label}`.toLowerCase().includes(q)) }))
        .filter((s) => s.items.length)
    : SECTIONS.filter((s) => s.id === active);
  const compact = values.appearance_compact_and_comfortable_layout === "Compact";

  return (
    <div className={`cx-settings${compact ? " cx-compact" : ""}`}>
      <nav className="cx-nav">
        <h1>Settings</h1>
        <input type="search" value={query} placeholder="Search settings..." aria-label="Search settings"
          onChange={(e) => setQuery(e.target.value)} />
        <div className="cx-tabs">
          {SECTIONS.map((s) => (
            <button key={s.id} aria-current={!q && active === s.id ? "page" : undefined}
              onClick={() => { setActive(s.id); setQuery(""); }}>{s.title}</button>
          ))}
        </div>
      </nav>

      <main className="cx-main">
        <p className="cx-status" role="status">{status}</p>
        {!shown.length && <p>No settings match your search.</p>}
        {shown.map((section) => (
          <section key={section.id}>
            <h2>{section.title}</h2>
            
            <div className="cx-card">
              {section.items.map((item) => (
                <div className="cx-row" key={item.key}>
                  <span>{item.label}</span>
                  <Control item={item} value={values[item.key] ?? DEFAULTS[item.key]}
                    onChange={(v) => change(item.key, v)} onOpen={setDialog} />
                </div>
              ))}
            </div>
            {section.id === "account" && !q && (
              <div className="cx-card">
                <h3>Linked accounts</h3>
                {accounts.map((acc) => (
                  <div className="cx-row" key={acc._id}>
                    <span>{acc.name} ({acc.provider})</span>
                    <button className="cx-btn" onClick={() => unlink(acc._id)}>Remove</button>
                  </div>
                ))}
                <form className="cx-form" onSubmit={linkAccount}>
                  <select aria-label="Platform" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                    <option value="instagram">Instagram</option><option value="facebook">Facebook</option>
                    <option value="whatsapp">WhatsApp</option><option value="meta">Meta Account Centre</option>
                  </select>
                  <input required placeholder="Display name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <input placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  <button className="cx-btn" type="submit">Add account</button>
                </form>
              </div>
            )}
          </section>
        ))}
      </main>
      {dialog && <ActionDialog item={dialog} api={api} onClose={() => setDialog(null)} />}
    </div>
  );
}