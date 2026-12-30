import React, { useCallback, useEffect, useRef, useState } from "react";
import { CACHE_KEY } from "./Appearance";

/* ---------- field helpers ---------- */
const text = (name, label, extra = {}) => ({ name, label, type: "text", required: true, ...extra });
const password = (name, label, extra = {}) => text(name, label, { type: "password", ...extra });
const pin = (name, label) => password(name, label, { inputMode: "numeric", pattern: "[0-9]{4,8}", maxLength: 8 });
const select = (name, label, options) => ({ name, label, type: "select", options, required: false });
const current = password("password", "Current password", { autoComplete: "current-password" });

/* ---------- action builders ---------- */
const form = (desc, fields, run, extra = {}) => ({ kind: "form", desc, fields, run, button: "Save", ...extra });
const info = (desc, run) => ({ kind: "info", desc, run });                       // runs as soon as it opens
const task = (desc, button, run, extra = {}) => ({ kind: "form", desc, fields: [], run, button, ...extra });
const people = (desc, load, buttons, extra = {}) => ({ kind: "people", desc, load, buttons, ...extra });

/* ---------- logout ---------- */
const signOut = () => setTimeout(() => {
  ["token", "conexa_token", CACHE_KEY].forEach((k) => localStorage.removeItem(k));
  window.location.reload();
}, 1500);

const account = (desc, fields, path, done, extra = {}) => form(desc, fields, async (api, f) => {
  await api(`/api/account/${path}`, "POST", f);
  if (extra.logout) signOut();
  return done;
}, extra);

/* ---------- people helpers ---------- */
const clean = (v) => String(v || "").trim().replace(/^@/, "").toLowerCase();
const userId = async (api, u) => (await api(`/api/contacts/user/${encodeURIComponent(clean(u.username))}`)).user._id;

const suggestions = async (api) => {
  const data = await api("/api/suggestions");
  if (!data.enabled || data.needsLocation)
    throw new Error("Turn on friend suggestions and allow location on your friends page first");
  return data.users;
};
const search = async (api, q) =>
  q.trim() ? (await api(`/api/contacts/search?q=${encodeURIComponent(q.trim())}`)).users : [];
const requests = async (api) =>
  (await api("/api/contacts/requests")).requests.map((r) => ({ ...r.from, requestId: r._id }));

const sendRequest = { label: "Add", primary: true, run: async (api, u) => {
  const data = await api(`/api/contacts/request/${await userId(api, u)}`, "POST");
  return data.message || "Request sent";
} };
const cancelRequest = { label: "Cancel request", run: async (api, u) => {
  await api(`/api/suggestions/request/${await userId(api, u)}`, "DELETE");
  return "Request cancelled";
} };
const block = { label: "Block", danger: true, confirm: true, run: async (api, u) => {
  await api(`/api/contacts/block/${await userId(api, u)}`, "POST");
  return "User blocked";
} };
const unblock = { label: "Unblock", primary: true, run: async (api, u) => {
  await api(`/api/contacts/block/${await userId(api, u)}`, "DELETE");
  return "User unblocked";
} };
const answer = (choice, label, done, primary) => ({ label, primary, run: async (api, u) => {
  await api(`/api/contacts/${choice}/${u.requestId}`, "POST");
  return done;
} });
const accept = answer("accept", "Confirm", "Request accepted", true);
const decline = answer("decline", "Delete", "Request rejected");

const finder = (desc, buttons) => people(desc, search, buttons, { searchable: true });
const inbox = people("People who want to chat with you", requests, [accept, decline]);

/* ---------- media ---------- */
const listDevices = async (kind, constraint) => {
  const stream = await navigator.mediaDevices.getUserMedia(constraint);
  const devices = await navigator.mediaDevices.enumerateDevices();
  stream.getTracks().forEach((t) => t.stop());
  return devices.filter((d) => d.kind === kind).map((d) => d.label || "Unnamed device").join("\n") || "No device found";
};

const feedback = (desc, kind) => form(desc, [text("message", "Your message", { type: "textarea" })],
  async (api, f) => { await api("/api/settings/feedback", "POST", { ...f, kind }); return "Sent. Thank you!"; },
  { button: "Send" });

export const ACTIONS = {
  /* account */
  account_account_information: info("Your name and email", async (api) => {
    const data = await api("/api/auth/me");
    const u = data.user || data.data?.user || data.data || data;
    return `Name: ${u.name || u.fullName || "not set"}\nEmail: ${u.email || "not set"}`;
  }),
  account_account_verification: info("Check if your email is verified", async (api) =>
    (await api("/api/account")).user.emailVerified ? "Your email is verified" : "Your email is not verified"),
  account_change_profile_picture: account("Set a new photo from an image link",
    [text("avatar", "Image link (https://...)", { type: "url", pattern: "https://.*", preview: true })], "avatar", "Picture saved"),
  account_change_email: account("Change your login email", [text("email", "New email", { type: "email" }), current], "email", "Email changed"),
  account_change_phone_number: account("Change your phone number", [text("phone", "New phone number", { type: "tel" })], "phone", "Phone number saved"),
  account_change_password: account("Change your password", [current,
    password("newPassword", "New password (8 or more)", { minLength: 8, autoComplete: "new-password" })],
    "password", "Password changed. Please log in again.", { logout: true }),
  account_download_account_data: task("Get a file of your profile and settings", "Download", async (api) => {
    const [{ user }, settings] = await Promise.all([api("/api/account"), api("/api/settings/export")]);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ user, ...settings }, null, 2)], { type: "application/json" }));
    link.download = "conexa-account.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return "Downloaded your profile and settings";
  }),
  account_deactivate_account: account("Deactivate your account", [current, text("confirm", "Type DEACTIVATE", { pattern: "DEACTIVATE" })],
    "deactivate", "Account deactivated", { logout: true, danger: true, button: "Deactivate" }),
  account_delete_account: account("Mark your account for deletion", [current, text("confirm", "Type DELETE", { pattern: "DELETE" })],
    "delete", "Account closed and marked for deletion", { logout: true, danger: true, button: "Delete account" }),

  /* security */
  security_set_pin: form("Create an app lock PIN", [pin("pin", "New PIN (4 to 8 digits)")],
    async (api, f) => { await api("/api/settings/pin", "POST", f); return "PIN saved"; }),
  security_change_pin: form("Change your current PIN", [pin("current", "Current PIN"), pin("pin", "New PIN (4 to 8 digits)")],
    async (api, f) => { await api("/api/settings/pin", "POST", f); return "PIN changed"; }),
  security_forgot_pin_recovery: task("Forgot your PIN? Reset it", "Start recovery", async () => {
    window.dispatchEvent(new Event("conexa-recover"));
    return "Follow the steps to reset your PIN";
  }),
  security_lock_immediately: task("Lock the app now", "Lock now", async (api) => {
    if (!(await api("/api/settings/pin")).hasPin) throw new Error("Set a PIN first");
    window.dispatchEvent(new Event("conexa-lock"));
    return "Locked";
  }),
  security_account_security_overview: info("Verification and last login", async (api) => {
    const { user } = await api("/api/account");
    const last = user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "not recorded";
    return `Email verified: ${user.emailVerified ? "yes" : "no"}\nLast login: ${last}`;
  }),
  security_log_out_all_other_devices: account("Log out on every device, including this one", [], "logout-all",
    "Logged out everywhere, including here", { logout: true, danger: true, button: "Log out everywhere" }),

  /* chat */
  chat_create_chat_folders: form("Make a new folder for chats", [text("name", "Folder name")],
    async (api, f) => { await api("/api/settings/folders", "POST", f); return "Folder created"; }, { button: "Create" }),
  chat_rename_folders: form("Rename a folder", [text("from", "Current name"), text("name", "New name")],
    async (api, f) => { await api("/api/settings/folders", "POST", f); return "Folder renamed"; }, { button: "Rename" }),

  /* privacy */
  privacy_privacy_settings_for_profile_information: account("Control who can see what", [
    select("profileVisibility", "Profile", ["public", "contacts", "private"]),
    select("lastSeenVisibility", "Last seen", ["everyone", "contacts", "nobody"]),
    select("onlineStatusVisibility", "Online status", ["everyone", "contacts", "nobody"]),
  ], "profile-privacy", "Privacy saved"),
  privacy_blocked_users_management: people("Users you have blocked", async (api) => (await api("/api/contacts/blocked")).users, [unblock]),
  privacy_unblock_users: people("Unblock someone", async (api) => (await api("/api/contacts/blocked")).users, [unblock]),

  /* discover */
  discover_discover_random_conexa_users: people("A random user", async (api) => {
    const users = await suggestions(api);
    return users.length ? [users[Math.floor(Math.random() * users.length)]] : [];
  }, [sendRequest]),
  discover_find_available_users: people("Suggestions for you", suggestions, [sendRequest]),
  discover_discover_user_profiles: finder("Find profiles by name or username", [sendRequest]),
  discover_search_and_filter_users: finder("Search for users", [sendRequest]),
  discover_send_chat_requests: finder("Search and send a request", [sendRequest]),
  discover_cancel_pending_requests: finder("Cancel a request you sent", [cancelRequest]),
  discover_accept_chat_requests: inbox,
  discover_reject_chat_requests: inbox,
  discover_block_users: finder("Search and block", [block]),
  discover_report_users: account("Report bad behaviour",
    [text("username", "Username to report"), text("reason", "Reason", { type: "textarea" })], "report", "Report sent", { button: "Report" }),

  /* media and groups */
  media_clear_cache: task("Remove the settings copy saved in this browser", "Clear", async () => {
    localStorage.removeItem(CACHE_KEY);
    return "Cleared this browser's copy of your settings";
  }),
  media_storage_usage_overview: info("Space used in this browser", async () => {
    const { usage = 0 } = (await navigator.storage?.estimate()) || {};
    return `This site uses about ${(usage / 1048576).toFixed(2)} MB in this browser`;
  }),
  groups_default_microphone_settings: task("Available microphones", "Check microphone", () => listDevices("audioinput", { audio: true })),
  groups_default_camera_settings: task("Available cameras", "Check camera", () => listDevices("videoinput", { video: true })),
  groups_camera_and_microphone_permissions: task("Camera and microphone permission", "Allow", async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    stream.getTracks().forEach((t) => t.stop());
    return "Camera and microphone are allowed";
  }),

  /* advanced */
  advanced_report_a_problem: feedback("Having a problem?", "problem"),
  advanced_send_feedback: feedback("Share your opinion", "feedback"),
  advanced_app_version_information: info("App version", async () => "Conexa 1.0.0"),
  advanced_reset_preferences: task("Restore all default settings", "Reset", async (api) => {
    await api("/api/settings", "DELETE");
    localStorage.removeItem(CACHE_KEY);
    setTimeout(() => window.location.reload(), 800);
    return "Reset";
  }, { danger: true }),
};

/* ---------- UI ---------- */
function Field({ f, value, onChange }) {
  const [show, setShow] = useState(false);
  const { name, label, type, options, preview, ...attrs } = f;
  const props = { ...attrs, value: value || "", onChange: (e) => onChange(e.target.value) };
  return (
    <label className="cxs-field">
      <span>{label}</span>
      {type === "select" ? (
        <select {...props}>
          <option value="">No change</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : type === "textarea" ? <textarea rows={4} {...props} /> : (
        <span className="cxs-inputwrap">
          <input {...props} type={type === "password" && show ? "text" : type} />
          {type === "password" &&
            <button type="button" className="cxs-link" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>}
        </span>
      )}
      {preview && value?.startsWith("https://") && <img className="cxs-preview" src={value} alt="Preview" />}
    </label>
  );
}

function People({ action, api }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState("");
  const latest = useRef(0);

  const load = useCallback(async (term) => {
    const id = ++latest.current;
    setError("");
    setUsers(null);
    try {
      const list = await action.load(api, term);
      // a missing list or an incomplete user must not crash the screen
      if (id === latest.current) setUsers((Array.isArray(list) ? list : []).filter(Boolean));
    } catch (err) {
      if (id === latest.current) { setError(err.message); setUsers([]); }
    }
  }, [action]);

  useEffect(() => {
    const t = setTimeout(() => load(q), action.searchable ? 350 : 0);
    return () => clearTimeout(t);
  }, [q, load]);

  const press = async (button, u, key) => {
    if (button.confirm && asking !== key) return setAsking(key);
    setAsking("");
    setBusy(key);
    try {
      const message = await button.run(api, u);
      setNotes((n) => ({ ...n, [u.username]: message }));
    } catch (err) {
      setError(err.message);
    }
    setBusy("");
  };

  return (
    <>
      {action.searchable &&
        <input className="cxs-search" type="search" autoFocus placeholder="Name or username" aria-label="Search people"
          value={q} onChange={(e) => setQ(e.target.value)} />}
      {error && <p className="cxs-note cxs-error" role="alert">{error}</p>}
      {!users && <div className="cxs-skeleton" aria-label="Loading" />}
      {users && !users.length && !error &&
        <p className="cxs-empty">{action.searchable && !q.trim() ? "Start typing to search" : "No one found"}</p>}
      {users?.map((u, i) => (
        <div className="cxs-person" key={u._id || u.username || i}>
          <span className="cxs-avatar">{u.avatar ? <img src={u.avatar} alt="" /> : String(u.name || u.fullName || u.username || "?")[0].toUpperCase()}</span>
          <span className="cxs-grow"><b>{u.name || u.fullName || u.username || "User"}</b>{u.username && <small>@{u.username}</small>}</span>
          {notes[u.username] ? <small role="status">{notes[u.username]}</small> : action.buttons.map((b) => {
            const key = `${u.username}:${b.label}`;
            return (
              <button key={b.label} type="button" disabled={!!busy} onClick={() => press(b, u, key)}
                className={`cxs-btn${b.primary ? " cxs-primary" : ""}${b.danger ? " cxs-danger" : ""}`}>
                {busy === key ? "..." : asking === key ? "Sure?" : b.label}
              </button>
            );
          })}
        </div>
      ))}
    </>
  );
}

function Task({ action, api }) {
  const [values, setValues] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      // empty optional fields are not sent
      const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ""));
      setResult({ ok: true, message: await action.run(api, filled) });
      setValues({});
    } catch (err) {
      setResult({ ok: false, message: err.message });
    }
    setBusy(false);
  };

  useEffect(() => { if (action.kind === "info") run(); }, []);

  return (
    <form onSubmit={(e) => { e.preventDefault(); run(); }}>
      
      {action.fields?.map((f) =>
        <Field key={f.name} f={f} value={values[f.name]} onChange={(v) => setValues((now) => ({ ...now, [f.name]: v }))} />)}
      {busy && action.kind === "info" && <div className="cxs-skeleton" aria-label="Loading" />}
      {result && <p role="status" className={`cxs-note ${result.ok ? "cxs-ok" : "cxs-error"}`}>{result.message}</p>}
      {action.kind === "form" &&
        <button type="submit" disabled={busy} className={`cxs-btn cxs-wide ${action.danger ? "cxs-danger" : "cxs-primary"}`}>
          {busy ? "Please wait..." : action.button}
        </button>}
    </form>
  );
}

export function ActionPanel({ item, api, onClose }) {
  const action = ACTIONS[item.key];
  const ref = useRef(null);

  // <dialog> gives Escape to close and keeps keyboard focus inside
  useEffect(() => {
    const el = ref.current;
    if (!el.open) el.showModal();
  }, []);

  return (
    <dialog ref={ref} className="cxs-panel" aria-label={item.label} onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="cxs-panel-body">
        <header>
          <button type="button" className="cxs-back" aria-label="Close" onClick={onClose}>←</button>
          <span><h3>{item.label}</h3><small>{action.desc}</small></span>
        </header>
        {action.kind === "people" ? <People action={action} api={api} /> : <Task action={action} api={api} />}
      </div>
    </dialog>
  );
}
