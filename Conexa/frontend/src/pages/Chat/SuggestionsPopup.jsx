import { useCallback, useEffect, useState } from "react";
import { MapPin, UserPlus, X } from "lucide-react";

const RAW = import.meta.env.VITE_API_URL || "http://localhost:5000";
const BASE = RAW.replace(/\/+$/, "").replace(/\/api$/, "");

const getToken = () => {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of ["token", "accessToken", "conexaToken", "conexa_token", "authToken", "jwt"]) {
      const value = store.getItem(key);
      if (value) return value.replace(/^"|"$/g, "");
    }
    for (let i = 0; i < store.length; i++) {
      try {
        const data = JSON.parse(store.getItem(store.key(i)));
        const found = data?.token || data?.accessToken || data?.data?.token;
        if (typeof found === "string") return found;
      } catch {
        /* not JSON */
      }
    }
  }
  return "";
};

async function call(path, method = "GET", body) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

const saveLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("No location support"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        call("/suggestions/location", "PUT", {
          latitude: coords.latitude,
          longitude: coords.longitude,
        }).then(resolve, reject),
      () => reject(new Error("Allow location")),
      { timeout: 10000 }
    );
  });

const nameOf = (u) => u?.name || u?.username || "User";

const primary =
  "rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50";
const secondary =
  "rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 disabled:opacity-50 dark:bg-white/[0.06] dark:text-slate-300";

function Card({ user, note, children }) {
  return (
    <div className="mb-2 rounded-2xl border border-slate-200 p-3 dark:border-white/[0.06]">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-sm font-bold text-white">
          {nameOf(user).slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{nameOf(user)}</p>
          <p className="truncate text-xs text-slate-400">@{user.username}</p>
          {note}
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">{children}</div>
    </div>
  );
}

const Empty = ({ children }) => <p className="py-8 text-center text-sm text-slate-400">{children}</p>;

export default function SuggestionsPopup({ onClose, onChanged }) {
  const [tab, setTab] = useState("suggestions");
  const [enabled, setEnabled] = useState(false);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [people, setPeople] = useState([]);
  const [requests, setRequests] = useState([]);
  const [friends, setFriends] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [r, f] = await Promise.all([call("/contacts/requests"), call("/contacts")]);
    setRequests(r.requests || []);
    setFriends(f.contacts || []);
    const s = await call("/suggestions");
    setEnabled(Boolean(s.enabled));
    setNeedsLocation(Boolean(s.needsLocation));
    setPeople(s.users || []);
  }, []);

  const run = async (action) => {
    setBusy(true);
    setError("");
    let message = "";
    try {
      await action?.();
    } catch (e) {
      message = e.message;
    }
    try {
      await load();
      onChanged?.();
    } catch (e) {
      message = message || e.message;
    }
    setError(message);
    setBusy(false);
  };

  useEffect(() => {
    run(async () => {
      const s = await call("/suggestions/settings");
      if (s.enabled) await saveLocation();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSuggestions = (on) =>
    run(async () => {
      await call("/suggestions/settings", "PUT", { enabled: on });
      if (on) await saveLocation();
    });

  const post = (path) => run(() => call(path, "POST"));

  const tabs = [
    ["suggestions", "Suggestions"],
    ["requests", `Requests (${requests.length})`],
    ["friends", `Friends (${friends.length})`],
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white text-slate-900 shadow-xl dark:bg-[#10141d] dark:text-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.06]">
          <h3 className="text-base font-bold">Suggestions</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400">
            <X size={18} />
          </button>
        </div>

        <div className="flex gap-2 px-4 pt-3">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={tab === key ? primary : secondary}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {error && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}
          {busy && <p className="mb-2 text-center text-xs text-slate-400">Loading...</p>}

          {tab === "suggestions" && !enabled && !busy && (
            <div className="py-8 text-center">
              <MapPin size={28} className="mx-auto mb-2 text-indigo-500" />
              <p className="text-sm font-semibold">Nearby people</p>
              <p className="mb-4 mt-1 text-xs text-slate-400">
                Your exact location stays private.
              </p>
              <button type="button" onClick={() => setSuggestions(true)} className={primary}>
                Turn on
              </button>
            </div>
          )}

          {tab === "suggestions" && enabled && (
            <>
              <div className="mb-3 flex justify-end">
                <button type="button" disabled={busy} onClick={() => setSuggestions(false)} className={secondary}>
                  Hide
                </button>
              </div>
              {needsLocation && (
                <div className="text-center">
                  <button type="button" onClick={() => run(saveLocation)} className={primary}>
                    Allow location
                  </button>
                </div>
              )}
              {!needsLocation && !busy && people.length === 0 && (
                <Empty>No one nearby</Empty>
              )}
              {people.map((u) => (
                <Card key={u._id} user={u} note={<p className="text-xs text-indigo-500">{u.label}</p>}>
                  {u.relation === "sent" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => call(`/suggestions/request/${u._id}`, "DELETE"))}
                      className={secondary}
                    >
                      Cancel
                    </button>
                  ) : (
                    <>
                      <button type="button" disabled={busy} onClick={() => post(`/suggestions/hide/${u._id}`)} className={secondary}>
                        Skip
                      </button>
                      <button type="button" disabled={busy} onClick={() => post(`/contacts/request/${u._id}`)} className={primary}>
                        <UserPlus size={13} className="mr-1 inline" />
                        Add
                      </button>
                    </>
                  )}
                </Card>
              ))}
            </>
          )}

          {tab === "requests" && (
            <>
              {!busy && requests.length === 0 && <Empty>No requests</Empty>}
              {requests.map((r) => (
                <Card
                  key={r._id}
                  user={r.from}
                  note={
                    <p className="mt-1 text-xs text-indigo-500">
                      {nameOf(r.from)} friend request
                    </p>
                  }
                >
                  <button type="button" disabled={busy} onClick={() => post(`/contacts/decline/${r._id}`)} className={secondary}>
                    Remove
                  </button>
                  <button type="button" disabled={busy} onClick={() => post(`/contacts/accept/${r._id}`)} className={primary}>
                    Accept
                  </button>
                </Card>
              ))}
            </>
          )}

          {tab === "friends" && (
            <>
              {!busy && friends.length === 0 && <Empty>No friends</Empty>}
              {friends.map((u) => (
                <Card key={u._id} user={u}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`${nameOf(u)} - unfriend?`)) {
                        run(() => call(`/contacts/${u._id}`, "DELETE"));
                      }
                    }}
                    className={secondary}
                  >
                    Unfriend
                  </button>
                </Card>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}