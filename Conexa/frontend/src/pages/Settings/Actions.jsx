import React, { useState } from "react";
import { CACHE_KEY } from "./appearance";

const field = (name, label, type = "text", optional = false) => ({ name, label, type, optional });
const pinFields = [field("pin", "New PIN (4 to 8 digits)", "password")];
const send = (kind) => ({ fields: [field("message", "Your message")],
  run: (api, f) => api("/api/settings/feedback", "POST", { ...f, kind }), done: "Sent" });

export const ACTIONS = {
  security_set_pin: { fields: pinFields, run: (api, f) => api("/api/settings/pin", "POST", f), done: "PIN saved" },
  security_change_pin: { fields: [field("current", "Current PIN", "password"), ...pinFields],
    run: (api, f) => api("/api/settings/pin", "POST", f), done: "PIN changed" },
  chat_create_chat_folders: { fields: [field("name", "Folder name")],
    run: (api, f) => api("/api/settings/folders", "POST", f), done: "Folder created" },
  chat_rename_folders: { fields: [field("from", "Current name"), field("name", "New name")],
    run: (api, f) => api("/api/settings/folders", "POST", f), done: "Folder renamed" },
  advanced_report_a_problem: send("problem"),
  advanced_send_feedback: send("feedback"),
  advanced_reset_preferences: { fields: [], run: async (api) => {
    await api("/api/settings", "DELETE");
    localStorage.removeItem(CACHE_KEY);
    window.location.reload();
  }, done: "Reset" },
  account_download_account_data: { fields: [], done: "Downloaded your settings and folders", run: async (api) => {
    const data = await api("/api/settings/export");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    link.download = "conexa-settings.json";
    link.click();
    URL.revokeObjectURL(link.href);
  } },
  media_clear_cache: { fields: [], done: "Cleared this browser's copy of your settings",
    run: async () => localStorage.removeItem(CACHE_KEY) },
  media_storage_usage_overview: { fields: [], run: async () => {
    const { usage = 0 } = (await navigator.storage?.estimate()) || {};
    return `This site uses about ${(usage / 1048576).toFixed(2)} MB in this browser`;
  } },
};

export function ActionDialog({ item, api, onClose }) {
  const action = ACTIONS[item.key];
  const [form, setForm] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await action.run(api, form);
      setMessage(typeof result === "string" ? result : action.done);
      setForm({});
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  };

  return (
    <div className="cx-overlay">
      <form className="cx-dialog" role="dialog" aria-label={item.label} onSubmit={submit}>
        <h3>{item.label}</h3>
        {action.fields.map((f) => (
          <label key={f.name}>{f.label}
            <input type={f.type} required={!f.optional} value={form[f.name] || ""}
              onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
          </label>
        ))}
        <p role="status">{message}</p>
        <button type="button" className="cx-btn" onClick={onClose}>Close</button>
        <button type="submit" className="cx-btn" disabled={busy}>Confirm</button>
      </form>
    </div>
  );
}

// ----- Device and account info -----
const show = (run) => ({ fields: [], run, done: "Done" });

const listDevices = async (kind, constraint) => {
  const stream = await navigator.mediaDevices.getUserMedia(constraint);
  const devices = await navigator.mediaDevices.enumerateDevices();
  stream.getTracks().forEach((track) => track.stop());
  const names = devices.filter((d) => d.kind === kind).map((d) => d.label || "Unnamed device");
  return names.join(", ") || "No device found";
};

Object.assign(ACTIONS, {
  groups_default_microphone_settings: show(() => listDevices("audioinput", { audio: true })),
  groups_default_camera_settings: show(() => listDevices("videoinput", { video: true })),
  groups_camera_and_microphone_permissions: show(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    stream.getTracks().forEach((track) => track.stop());
    return "Camera and microphone are allowed";
  }),
  account_account_information: show(async (api) => {
    const data = await api("/api/auth/me");
    const user = data.user || data.data?.user || data.data || data;
    return `Name: ${user.name || user.fullName || "not set"}, Email: ${user.email || "not set"}`;
  }),
  advanced_app_version_information: show(async () => "Conexa 1.0.0"),
});

// ----- Account actions -----
const post = (path, body) => (api) => api(`/api/account/${path}`, "POST", body);
const signOut = () => setTimeout(() => {
  localStorage.removeItem("token");
  localStorage.removeItem("conexa_token");
  window.location.reload();
}, 2000);
const password = field("password", "Current password", "password");

const account = (fields, path, done, logout) => ({
  fields, done,
  run: async (api, f) => { await post(path, f)(api); if (logout) signOut(); },
});

Object.assign(ACTIONS, {
  account_change_password: account([password, field("newPassword", "New password (8 or more)", "password")],
    "password", "Password changed. Please log in again.", true),
  account_change_email: account([field("email", "New email", "email"), password], "email", "Email changed"),
  account_change_phone_number: account([field("phone", "New phone number", "tel")], "phone", "Phone number saved"),
  account_deactivate_account: account([password, field("confirm", "Type DEACTIVATE")],
    "deactivate", "Account deactivated", true),
  account_delete_account: account([password, field("confirm", "Type DELETE")],
    "delete", "Account closed and marked for deletion", true),
  security_log_out_all_other_devices: account([], "logout-all", "Logged out everywhere, including here", true),
  account_account_verification: show(async (api) => {
    const { user } = await api("/api/account");
    return user.emailVerified ? "Your email is verified" : "Your email is not verified";
  }),
  security_account_security_overview: show(async (api) => {
    const { user } = await api("/api/account");
    const last = user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "not recorded";
    return `Email verified: ${user.emailVerified ? "yes" : "no"}. Last login: ${last}`;
  }),
  account_download_account_data: show(async (api) => {
    const [{ user }, settings] = await Promise.all([api("/api/account"), api("/api/settings/export")]);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ user, ...settings }, null, 2)], { type: "application/json" }));
    link.download = "conexa-account.json";
    link.click();
    URL.revokeObjectURL(link.href);
    return "Downloaded your profile and settings";
  }),
});

// ----- More actions -----
Object.assign(ACTIONS, {
  account_change_profile_picture: account([field("avatar", "Image link (https://...)", "url")], "avatar", "Picture saved"),
  privacy_privacy_settings_for_profile_information: account([
    field("profileVisibility", "Profile: public, contacts or private", "text", true),
    field("lastSeenVisibility", "Last seen: everyone, contacts or nobody", "text", true),
    field("onlineStatusVisibility", "Online status: everyone, contacts or nobody", "text", true),
  ], "profile-privacy", "Privacy saved"),
  discover_report_users: account([field("username", "Username to report"), field("reason", "Reason")], "report", "Report sent"),
  security_forgot_pin_recovery: account([password], "reset-pin", "PIN removed. Use Set PIN to make a new one."),
});
// ----- People: discover, requests, block -----
const clean = (v) => String(v || "").trim().replace(/^@/, "").toLowerCase();
const names = (users, empty) => users.map((u) => `${u.name} (@${u.username})`).join(", ") || empty;
const username = field("username", "Username");
const ask = (run, done = "Done", fields = [username]) => ({ fields, run, done });
const findUser = async (api, name) => (await api(`/api/contacts/user/${encodeURIComponent(clean(name))}`)).user;

const suggestions = async (api) => {
  const data = await api("/api/suggestions");
  if (!data.enabled || data.needsLocation)
    throw new Error("Turn on friend suggestions and allow location on your friends page first");
  return data.users;
};

const answer = async (api, name, choice) => {
  const { requests } = await api("/api/contacts/requests");
  const request = requests.find((r) => r.from.username === clean(name));
  if (!request) throw new Error("No request from that username");
  await api(`/api/contacts/${choice}/${request._id}`, "POST");
};

const search = ask(async (api, f) => {
  const { users } = await api(`/api/contacts/search?q=${encodeURIComponent(f.q.trim())}`);
  return names(users, "No users found");
}, "Done", [field("q", "Name or username")]);

Object.assign(ACTIONS, {
  discover_discover_random_conexa_users: show(async (api) => {
    const users = await suggestions(api);
    return names(users.length ? [users[Math.floor(Math.random() * users.length)]] : [], "No one to suggest");
  }),
  discover_find_available_users: show(async (api) => names(await suggestions(api), "No one available")),
  discover_discover_user_profiles: search,
  discover_search_and_filter_users: search,
  discover_send_chat_requests: ask(async (api, f) => {
    const user = await findUser(api, f.username);
    const data = await api(`/api/contacts/request/${user._id}`, "POST");
    return data.message;
  }),
  discover_accept_chat_requests: ask((api, f) => answer(api, f.username, "accept"), "Request accepted"),
  discover_reject_chat_requests: ask((api, f) => answer(api, f.username, "decline"), "Request rejected"),
  discover_cancel_pending_requests: ask(async (api, f) => {
    const user = await findUser(api, f.username);
    await api(`/api/suggestions/request/${user._id}`, "DELETE");
  }, "Request cancelled"),
  discover_block_users: ask(async (api, f) => {
    const user = await findUser(api, f.username);
    await api(`/api/contacts/block/${user._id}`, "POST");
  }, "User blocked"),
  privacy_blocked_users_management: show(async (api) =>
    names((await api("/api/contacts/blocked")).users, "You have not blocked anyone")),
  privacy_unblock_users: ask(async (api, f) => {
    const user = await findUser(api, f.username);
    await api(`/api/contacts/block/${user._id}`, "DELETE");
  }, "User unblocked"),
});

Object.assign(ACTIONS, {
  security_lock_immediately: show(async (api) => {
    if (!(await api("/api/settings/pin")).hasPin) throw new Error("Set a PIN first");
    window.dispatchEvent(new Event("conexa-lock"));
    return "Locked";
  }),
});
Object.assign(ACTIONS, {
  security_forgot_pin_recovery: show(async () => {
    window.dispatchEvent(new Event("conexa-recover"));
    return "Follow the steps to reset your PIN";
  }),
});
