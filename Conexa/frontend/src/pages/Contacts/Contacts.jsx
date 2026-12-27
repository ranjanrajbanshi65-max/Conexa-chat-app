import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  MessageCircle,
  UserMinus,
  Ban,
  Check,
  X,
  Users,
  UserPlus,
} from "lucide-react";

// FIX: VITE_API_URL may already end with "/api" (e.g. http://localhost:5000/api).
// Remove trailing slashes and a trailing "/api", then add "/api" exactly once.
const RAW_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = `${RAW_BASE.replace(/\/+$/, "").replace(/\/api$/, "")}/api`;

const COLORS = [
  "from-indigo-500 to-violet-500",
  "from-violet-500 to-fuchsia-500",
  "from-emerald-500 to-teal-500",
  "from-orange-500 to-amber-500",
  "from-cyan-500 to-blue-500",
  "from-rose-500 to-pink-500",
];

const TOKEN_KEYS = [
  "token",
  "accessToken",
  "conexaToken",
  "conexa_token",
  "authToken",
  "jwt",
];

const getToken = () => {
  const stores = [localStorage, sessionStorage];

  for (const store of stores) {
    for (const key of TOKEN_KEYS) {
      const value = store.getItem(key);
      if (value) return value.replace(/^"|"$/g, "");
    }

    // token saved inside a JSON object, e.g. {"user":..., "token":"eyJ..."}
    for (let i = 0; i < store.length; i++) {
      try {
        const parsed = JSON.parse(store.getItem(store.key(i)));
        const found =
          parsed?.token || parsed?.accessToken || parsed?.data?.token;
        if (typeof found === "string") return found;
      } catch {
        /* not JSON */
      }
    }
  }
  return "";
};

async function api(path, method = "GET") {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || "Request failed");
  return data;
}

// Accepts many possible shapes from the backend
function normalize(item) {
  const u =
    item?.user ||
    item?.contact ||
    item?.friend ||
    item?.from ||
    item ||
    {};

  const fullName =
    u.name ||
    u.fullName ||
    [u.firstName, u.lastName].filter(Boolean).join(" ") ||
    u.username ||
    "";

  return {
    id: u._id || u.id,
    requestId: item?._id || item?.id,
    name: fullName || "Unknown user",
    username: u.username || "",
    online: Boolean(u.online || u.isOnline || u.status === "online"),
  };
}

function toList(data) {
  if (Array.isArray(data)) return data;
  return (
    data?.contacts ||
    data?.friends ||
    data?.requests ||
    data?.users ||
    []
  );
}

function Avatar({ name, online }) {
  const color = COLORS[(name.charCodeAt(0) || 0) % COLORS.length];
  return (
    <div
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${color} text-sm font-bold text-white`}
    >
      {name.slice(0, 1).toUpperCase()}
      {online && (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0c1018]" />
      )}
    </div>
  );
}

function Contacts() {
  const navigate = useNavigate();

  const [contacts, setContacts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("All");
  const [busyId, setBusyId] = useState("");
  const [confirm, setConfirm] = useState(null); // { type, person }

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [c, r] = await Promise.allSettled([
      api("/contacts"),
      api("/contacts/requests"),
    ]);

    if (c.status === "fulfilled") {
      setContacts(toList(c.value).map(normalize));
    } else {
      setError(c.reason?.message || "Could not load contacts.");
    }

    if (r.status === "fulfilled") {
      setRequests(toList(r.value).map(normalize));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    const value = query.trim().toLowerCase();
    const source = tab === "Requests" ? requests : contacts;

    return source.filter((p) => {
      const matchesSearch =
        !value ||
        p.name.toLowerCase().includes(value) ||
        p.username.toLowerCase().includes(value);
      const matchesTab = tab !== "Online" || p.online;
      return matchesSearch && matchesTab;
    });
  }, [contacts, requests, query, tab]);

  const run = async (person, action) => {
    setBusyId(person.id);
    setError("");
    try {
      if (action === "remove") {
        await api(`/contacts/${person.id}`, "DELETE");
        setContacts((c) => c.filter((p) => p.id !== person.id));
      } else if (action === "block") {
        await api(`/contacts/block/${person.id}`, "POST");
        setContacts((c) => c.filter((p) => p.id !== person.id));
      } else if (action === "accept") {
        await api(`/contacts/accept/${person.requestId}`, "POST");
        setRequests((r) => r.filter((p) => p.requestId !== person.requestId));
        load();
      } else if (action === "decline") {
        await api(`/contacts/decline/${person.requestId}`, "POST");
        setRequests((r) => r.filter((p) => p.requestId !== person.requestId));
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusyId("");
      setConfirm(null);
    }
  };

  const tabs = [
    { id: "All", label: "All" },
    { id: "Online", label: "Online" },
    { id: "Requests", label: "Requests", count: requests.length },
  ];

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white dark:bg-[#0c1018]">
      {/* Header */}
      <div className="shrink-0 border-b border-slate-200 px-4 py-4 dark:border-white/[0.06]">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Contacts</h1>
            <p className="mt-0.5 text-xs text-slate-400">
              {contacts.length} {contacts.length === 1 ? "friend" : "friends"}
            </p>
          </div>
        </div>

        <div className="relative">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts"
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
          />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                tab === t.id
                  ? "bg-indigo-500 text-white"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:bg-white/[0.08]"
              }`}
            >
              {t.label}
              {t.count > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    tab === t.id
                      ? "bg-white/25 text-white"
                      : "bg-indigo-500 text-white"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {error && (
          <div className="m-2 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading && (
          <p className="py-16 text-center text-sm text-slate-400">
            Loading contacts...
          </p>
        )}

        {!loading && list.length === 0 && !error && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-500 dark:bg-indigo-500/10">
              {tab === "Requests" ? <UserPlus size={24} /> : <Users size={24} />}
            </div>
            <p className="text-sm font-semibold">
              {tab === "Requests"
                ? "No friend requests"
                : query
                ? "No contacts match your search"
                : tab === "Online"
                ? "No friends online right now"
                : "No contacts yet"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {tab === "All" && !query
                ? "Tap + in Messages to find and add friends."
                : "Try a different filter or search."}
            </p>
          </div>
        )}

        {!loading &&
          list.map((person) => (
            <div
              key={person.requestId || person.id}
              className="mb-1 flex items-center gap-3 rounded-2xl p-3 transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            >
              <Avatar name={person.name} online={person.online} />

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{person.name}</p>
                <p className="truncate text-xs text-slate-400">
                  {person.username ? `@${person.username} · ` : ""}
                  {person.online ? "Online" : "Offline"}
                </p>
              </div>

              {tab === "Requests" ? (
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    disabled={busyId === person.id}
                    onClick={() => run(person, "accept")}
                    aria-label="Accept"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600 disabled:opacity-50"
                  >
                    <Check size={17} />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === person.id}
                    onClick={() => run(person, "decline")}
                    aria-label="Decline"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 disabled:opacity-50 dark:bg-white/[0.05]"
                  >
                    <X size={17} />
                  </button>
                </div>
              ) : (
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate("/chat")}
                    aria-label="Chat"
                    title="Chat"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600"
                  >
                    <MessageCircle size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: "remove", person })}
                    aria-label="Remove"
                    title="Remove"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700 dark:bg-white/[0.05]"
                  >
                    <UserMinus size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: "block", person })}
                    aria-label="Block"
                    title="Block"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-rose-50 hover:text-rose-500 dark:bg-white/[0.05]"
                  >
                    <Ban size={17} />
                  </button>
                </div>
              )}
            </div>
          ))}
      </div>

      {/* Confirm dialog */}
      {confirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirm(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-xl dark:bg-[#10141d]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold">
              {confirm.type === "block" ? "Block" : "Remove"}{" "}
              {confirm.person.name}?
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              {confirm.type === "block"
                ? "They won't be able to message you or send you requests."
                : "They will be removed from your contacts."}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="flex-1 rounded-xl bg-slate-100 py-2 text-sm font-semibold text-slate-600 dark:bg-white/[0.05] dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirm.person.id}
                onClick={() => run(confirm.person, confirm.type)}
                className="flex-1 rounded-xl bg-rose-500 py-2 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:opacity-50"
              >
                {confirm.type === "block" ? "Block" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Contacts;