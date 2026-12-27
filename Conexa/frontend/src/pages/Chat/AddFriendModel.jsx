import React, { useEffect, useState } from "react";
import AddFriendModal from "../../components/AddFriendModal";
import {
  Check,
  Copy,
  Facebook,
  Mail,
  MessageCircle,
  Music2,
  Search,
  Send,
  Smartphone,
  UserPlus,
  X,
} from "lucide-react";

const RAW_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = `${RAW_BASE.replace(/\/+$/, "").replace(/\/api$/, "")}/api`;

const TOKEN_KEYS = ["token", "accessToken", "conexaToken", "conexa_token", "authToken", "jwt"];

const [addOpen, setAddOpen] = useState(false);

function getToken() {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of TOKEN_KEYS) {
      const value = store.getItem(key);
      if (value) return value.replace(/^"|"$/g, "");
    }
    for (let i = 0; i < store.length; i++) {
      try {
        const parsed = JSON.parse(store.getItem(store.key(i)));
        const found = parsed?.token || parsed?.accessToken || parsed?.data?.token;
        if (typeof found === "string") return found;
      } catch {
        /* not JSON */
      }
    }
  }
  return "";
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || data?.error || `Request failed: ${response.status}`);
  }
  return data;
}

export default function AddFriendModal({ open, onClose, onFriendAdded, userId }) {
  const [tab, setTab] = useState("invite");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sendingId, setSendingId] = useState("");
  const [sentIds, setSentIds] = useState([]);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const inviteLink = `${window.location.origin}/register?ref=${encodeURIComponent(
    userId || "conexa"
  )}`;
  const inviteMessage = `Hi! Join me on Conexa so we can chat. Create your account here: ${inviteLink}`;
  const encodedMessage = encodeURIComponent(inviteMessage);

  useEffect(() => {
    if (!open) {
      setTab("invite");
      setQuery("");
      setResults([]);
      setPhone("");
      setError("");
      setNotice("");
      setSentIds([]);
    }
  }, [open]);
//============================================
//NEW CHAT
//============================================
   <div className="px-3 pt-3">
     <button
       type="button"
       onClick={() => {
         setSheetOpen(false);
         setAddOpen(true);
       }}
       className="flex w-full items-center gap-3 rounded-2xl bg-indigo-50 p-3 text-left transition hover:bg-indigo-100 dark:bg-indigo-500/10"
     >
       <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500 text-white">
         <UserPlus size={18} />
       </span>
       <span>
         <span className="block text-sm font-semibold">Add friends</span>
         <span className="block text-xs text-slate-400">
           Invite by WhatsApp, Facebook, TikTok or phone
         </span>
       </span>
     </button>
   </div>

  // Search people who already have a Conexa account
  useEffect(() => {
    if (!open || tab !== "find") return undefined;

    const value = query.trim();
    if (!value) {
      setResults([]);
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");
        const data = await apiFetch(`/contacts/search?q=${encodeURIComponent(value)}`);
        const users = data?.users || data?.contacts || data?.results || data?.data || [];
        setResults(Array.isArray(users) ? users : []);
      } catch (err) {
        setError(err.message || "Unable to search users.");
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, tab, open]);

  if (!open) return null;

  const sendFriendRequest = async (user) => {
    const id = user?._id || user?.id || user?.userId;
    if (!id) {
      setError("This user does not have a valid ID.");
      return;
    }
    try {
      setSendingId(String(id));
      setError("");
      await apiFetch(`/contacts/request/${id}`, { method: "POST" });
      setSentIds((current) => [...current, String(id)]);
      onFriendAdded?.(user);
    } catch (err) {
      setError(err.message || "Unable to send friend request.");
    } finally {
      setSendingId("");
    }
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      setError("Unable to copy. Please copy the link manually.");
      return false;
    }
  };

  const copyLink = async () => {
    if (await copyText(inviteLink)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const open_ = (url) => window.open(url, "_blank", "noopener,noreferrer");

  const digits = phone.replace(/[^\d]/g, "");

  const shareWhatsApp = () => {
    setError("");
    setNotice("");
    // With a number it opens that chat; without one WhatsApp lets you pick a contact.
    open_(
      digits
        ? `https://wa.me/${digits}?text=${encodedMessage}`
        : `https://wa.me/?text=${encodedMessage}`
    );
  };

  const shareSms = () => {
    setError("");
    setNotice("");
    window.location.href = `sms:${phone.trim()}?&body=${encodedMessage}`;
  };

  const shareFacebook = () => {
    setError("");
    setNotice("");
    open_(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        inviteLink
      )}&quote=${encodedMessage}`
    );
  };

  const shareTikTok = async () => {
    setError("");
    if (await copyText(inviteMessage)) {
      setNotice("Invite message copied. Paste it in a TikTok message to your friend.");
      open_("https://www.tiktok.com/messages");
    }
  };

  const shareEmail = () => {
    setError("");
    setNotice("");
    window.location.href = `mailto:?subject=${encodeURIComponent(
      "Join me on Conexa"
    )}&body=${encodedMessage}`;
  };

  const inviteOptions = [
    { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle size={20} />, color: "bg-emerald-500", action: shareWhatsApp },
    { id: "sms", label: "SMS", icon: <Smartphone size={20} />, color: "bg-sky-500", action: shareSms },
    { id: "facebook", label: "Facebook", icon: <Facebook size={20} />, color: "bg-blue-600", action: shareFacebook },
    { id: "tiktok", label: "TikTok", icon: <Music2 size={20} />, color: "bg-slate-900", action: shareTikTok },
    { id: "email", label: "Email", icon: <Mail size={20} />, color: "bg-rose-500", action: shareEmail },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#111722] sm:rounded-2xl">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <UserPlus size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Add Friends</h2>
              <p className="text-xs text-slate-400">Invite friends or find people on Conexa</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <X size={19} />
          </button>
        </div>

        {/* TABS */}
        <div className="flex gap-2 border-b border-slate-200 px-5 py-3 dark:border-white/[0.06]">
          {[
            { id: "invite", label: "Invite friends" },
            { id: "find", label: "Find on Conexa" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setError("");
                setNotice("");
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* BODY */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              {notice}
            </div>
          )}

          {tab === "invite" ? (
            <>
              <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Friend's phone number (optional)
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                placeholder="With country code, e.g. 9779812345678"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Used for WhatsApp and SMS. Leave empty to pick a contact in the app.
              </p>

              <p className="mb-2 mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Send the invite with
              </p>
              <div className="grid grid-cols-5 gap-2">
                {inviteOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                  >
                    <span className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${item.color}`}>
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4 dark:border-indigo-500/10 dark:bg-indigo-500/5">
                <p className="text-sm font-semibold text-slate-800 dark:text-white">Your invite link</p>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Your friend creates an account with this link, then you can chat.
                </p>
                <div className="mt-3 flex gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs text-slate-500 dark:border-white/[0.06] dark:bg-[#0c1018] dark:text-slate-400">
                    {inviteLink}
                  </div>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <Search size={17} className="mr-2 shrink-0 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, username, phone or email..."
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-white"
                />
              </div>

              <div className="mt-4">
                {loading ? (
                  <div className="py-10 text-center text-sm text-slate-400">Searching Conexa users...</div>
                ) : !query.trim() ? (
                  <div className="py-8 text-center">
                    <Search size={30} className="mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Start searching for people</p>
                  </div>
                ) : results.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-white/[0.08]">
                    <UserPlus size={28} className="mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">No Conexa user found</p>
                    <button
                      type="button"
                      onClick={() => setTab("invite")}
                      className="mt-2 text-xs font-semibold text-indigo-600 underline"
                    >
                      Invite them to join instead
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {results.map((user, index) => {
                      const id = String(user?._id || user?.id || user?.userId || index);
                      const name =
                        user?.name || user?.fullName || user?.displayName || user?.username || "Conexa User";
                      const username = user?.username || "";
                      const sent = sentIds.includes(id);
                      const sending = sendingId === id;

                      return (
                        <div
                          key={id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/[0.06]"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
                            {name.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{name}</p>
                            {username && <p className="truncate text-xs text-slate-400">@{username}</p>}
                          </div>
                          <button
                            type="button"
                            disabled={sent || sending}
                            onClick={() => sendFriendRequest(user)}
                            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                              sent
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                                : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                            }`}
                          >
                            {sent ? (
                              <>
                                <Check size={14} /> Request Sent
                              </>
                            ) : sending ? (
                              "Sending..."
                            ) : (
                              <>
                                <Send size={14} /> Add
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-3 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.04]"
          >
            Close
          </button>
        </div>
      </div>
         <AddFriendModal open={addOpen} onClose={() => setAddOpen(false)} userId={myId} />
    </div>
  );
}