import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { SECTIONS, DEFAULTS } from "./settingsConfig";
import { applyAppearance, readCache, CACHE_KEY } from "./Appearance";
import { ACTIONS, ActionPanel } from "./Actions";
import "./Settings.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "").replace(/\/api$/i, "");

const ICONS = { account: "👤", privacy: "🔒", security: "🛡️", chat: "💬", groups: "👥", media: "🖼️",
  discover: "🧭", advanced: "⚙️", appearance: "🎨", notifications: "🔔" };
const icon = (key) => ICONS[String(key).split("_")[0]] || "⚙️";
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

function Control({ item, value, onChange }) {
  const props = { "aria-label": item.label };
  if (item.type === "toggle")
    return <input {...props} type="checkbox" role="switch" className="cxs-toggle" checked={value}
      onChange={(e) => onChange(e.target.checked)} />;
  if (item.type === "select")
    return <select {...props} value={value} onChange={(e) => onChange(e.target.value)}>
      {item.options.map((o) => <option key={o}>{o}</option>)}
    </select>;
  if (item.type === "days") {
    const picked = value ? value.split(",") : [];
    const flip = (d) => onChange(DAYS.filter((x) => (x === d ? !picked.includes(d) : picked.includes(x))).join(","));
    return <div className="cxs-days">{DAYS.map((d) =>
      <button key={d} type="button" aria-pressed={picked.includes(d)} className="cxs-btn" onClick={() => flip(d)}>{d}</button>)}
    </div>;
  }
  return <input {...props} type={item.type} value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} />;
}

export default function Settings() {
  const { user } = useAuth();
  const [active, setActive] = useState(SECTIONS[0].id);
  const [query, setQuery] = useState("");
  const [values, setValues] = useState(() => ({ ...DEFAULTS, ...readCache() }));
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null);
  const [accounts, setAccounts] = useState(user?.connectedAccounts || []);
  const [form, setForm] = useState({ provider: "instagram", name: "", username: "" });
  const pending = useRef({});
  const timer = useRef(null);

  const saving = useRef(Promise.resolve());

  const flush = () => {
    clearTimeout(timer.current);
    saving.current = saving.current.then(async () => {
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
    });
    return saving.current;
  };

  useEffect(() => { setAccounts(user?.connectedAccounts || []); }, [user]);

  useEffect(() => {
    api("/api/settings")
      .then((data) => setValues((now) => {
        const next = { ...now, ...data.values, ...pending.current };
        if (!next.appearance_save_theme_preference_in_database)
          next.appearance_theme = now.appearance_theme;
        return next;
      }))
      .catch(() => setStatus("Could not load from the server. Showing this device's copy."));
    return () => { flush(); };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(values)); } catch {}
    applyAppearance(values);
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
    } catch (err) { setStatus(`Could not add the account: ${err.message}`); }
  };

  const unlink = async (id) => {
    try { setAccounts((await api(`/api/accounts/unlink/${id}`, "DELETE")).connectedAccounts); }
    catch (err) { setStatus(`Could not remove the account: ${err.message}`); }
  };

  const q = query.trim().toLowerCase();
  const shown = q
    ? SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => `${s.title} ${i.label}`.toLowerCase().includes(q)) }))
        .filter((s) => s.items.length)
    : SECTIONS.filter((s) => s.id === active);
  const compact = values.appearance_compact_and_comfortable_layout === "Compact";

  const row = (item) => {
    const head = (desc) => (
      <>
        <span className="cxs-icon" aria-hidden="true">{icon(item.key)}</span>
        <span className="cxs-grow"><b>{item.label}</b>{desc && <small>{desc}</small>}</span>
      </>
    );
    if (item.type !== "action")
      return (
        <div className="cxs-row" key={item.key}>
          {head()}
          <Control item={item} value={values[item.key] ?? DEFAULTS[item.key]} onChange={(v) => change(item.key, v)} />
        </div>
      );
    const action = ACTIONS[item.key];
    return (
      <button type="button" className="cxs-row" key={item.key} disabled={!action} onClick={() => setDialog(item)}>
        {head(action ? action.desc : "Coming soon")}
        {action && <span className="cxs-chevron" aria-hidden="true">›</span>}
      </button>
    );
  };

  return (
    <div className={`cxs-settings${compact ? " cxs-compact" : ""}`}>
      <nav className="cxs-nav">
        <h1>Settings</h1>
        <input className="cxs-search" type="search" value={query} placeholder="Search settings..."
          aria-label="Search settings" onChange={(e) => setQuery(e.target.value)} />
        <div className="cxs-tabs">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" aria-current={!q && active === s.id ? "page" : undefined}
              onClick={() => { setActive(s.id); setQuery(""); }}>
              <span className="cxs-icon" aria-hidden="true">{icon(s.id)}</span>{s.title}
            </button>
          ))}
        </div>
      </nav>

      <main className="cxs-main">
        <p className="cxs-status" role="status">{status}</p>
        {!shown.length && <p className="cxs-empty">No settings match your search.</p>}
        {shown.map((section) => (
          <section key={section.id}>
            <h2>{section.title}</h2>
            <div className="cxs-card">{section.items.map(row)}</div>
            {section.id === "account" && !q && (
              <div className="cxs-card">
                <h3>Linked accounts</h3>
                {accounts.map((acc) => (
                  <div className="cxs-row" key={acc._id}>
                    <span className="cxs-grow">{acc.name} ({acc.provider})</span>
                    <button type="button" className="cxs-btn" onClick={() => unlink(acc._id)}>Remove</button>
                  </div>
                ))}
                <form className="cxs-form" onSubmit={linkAccount}>
                  <select aria-label="Platform" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                    <option value="instagram">Instagram</option><option value="facebook">Facebook</option>
                    <option value="whatsapp">WhatsApp</option><option value="meta">Meta Account Centre</option>
                  </select>
                  <input required placeholder="Display name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <input placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  <button className="cxs-btn cxs-primary" type="submit">Add account</button>
                </form>
              </div>
            )}
          </section>
        ))}
      </main>
      {dialog && <ActionPanel key={dialog.key} item={dialog} api={api} onClose={() => setDialog(null)} />}
    </div>
  );
}
