import { useCallback, useEffect, useState } from "react";
import "./FriendSuggestions.css";

// Zarurat ho to ye 2 cheezein badlein
const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/(api\/?)?$/, "");
const getToken = () =>
  localStorage.getItem("token") ||
  localStorage.getItem("accessToken") ||
  sessionStorage.getItem("token");

async function api(path, method = "GET", body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Error ${res.status}`);
  return data;
}

const saveLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Browser location support nahi karta"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        api("/suggestions/location", "PUT", {
          latitude: coords.latitude,
          longitude: coords.longitude,
        }).then(resolve, reject),
      () => reject(new Error("Location permission allow karein")),
      { timeout: 10000 }
    );
  });

function Person({ user, subtitle, children }) {
  const name = user.name || user.username;
  const src = user.avatar?.startsWith("/") ? API + user.avatar : user.avatar;
  return (
    <li className="fs-card">
      <div className="fs-avatar">
        {src ? <img src={src} alt="" /> : name?.slice(0, 2).toUpperCase()}
      </div>
      <div className="fs-info">
        <strong>{name}</strong>
        <span>{subtitle}</span>
      </div>
      <div className="fs-actions">{children}</div>
    </li>
  );
}

export default function FriendSuggestions() {
  const [tab, setTab] = useState("suggestions");
  const [enabled, setEnabled] = useState(false);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [s, r, f] = await Promise.all([
      api("/suggestions"),
      api("/contacts/requests"),
      api("/contacts"),
    ]);
    setEnabled(s.enabled);
    setNeedsLocation(Boolean(s.needsLocation));
    setSuggestions(s.users);
    setRequests(r.requests);
    setFriends(f.contacts);
  }, []);

  // Har action ke liye: chalao, list refresh karo, error dikhao
  const run = async (action) => {
    setError("");
    try {
      await action?.();
    } catch (e) {
      setError(e.message);
    }
    try {
      await load();
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  useEffect(() => {
    run(async () => {
      const s = await api("/suggestions/settings");
      if (s.enabled) await saveLocation();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = () =>
    run(async () => {
      await api("/suggestions/settings", "PUT", { enabled: !enabled });
      if (!enabled) await saveLocation();
    });

  const remove = (user) => {
    if (!window.confirm(`${user.name} ko friends se remove karein?`)) return;
    run(() => api(`/contacts/${user._id}`, "DELETE"));
  };

  const tabs = [
    ["suggestions", "Suggestions"],
    ["requests", `Requests (${requests.length})`],
    ["friends", `Friends (${friends.length})`],
  ];

  return (
    <div className="fs-page">
      <header className="fs-header">
        <div>
          <h2>Friends</h2>
          <p>Aas-paas ke active logon se judein</p>
        </div>
        <label className="fs-toggle">
          <span>Suggestions {enabled ? "On" : "Off"}</span>
          <input type="checkbox" checked={enabled} onChange={toggle} disabled={loading} />
          <i />
        </label>
      </header>

      <nav className="fs-tabs">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>

      {error && <div className="fs-error">{error}</div>}
      {loading && <p className="fs-empty">Loading...</p>}

      {!loading && tab === "suggestions" && (
        <>
          {!enabled && <p className="fs-empty">Suggestions off hain. Upar se on karein.</p>}
          {enabled && needsLocation && (
            <p className="fs-empty">
              Location chahiye.{" "}
              <button className="fs-btn primary" onClick={() => run(saveLocation)}>
                Allow location
              </button>
            </p>
          )}
          {enabled && !needsLocation && !suggestions.length && (
            <p className="fs-empty">Abhi koi suggestion nahi hai.</p>
          )}
          <ul className="fs-list">
            {suggestions.map((u) => (
              <Person key={u._id} user={u} subtitle={u.label}>
                {u.relation === "sent" ? (
                  <button className="fs-btn" onClick={() => run(() => api(`/suggestions/request/${u._id}`, "DELETE"))}>
                    Cancel request
                  </button>
                ) : (
                  <>
                    <button className="fs-btn primary" onClick={() => run(() => api(`/contacts/request/${u._id}`, "POST"))}>
                      Add friend
                    </button>
                    <button className="fs-btn" onClick={() => run(() => api(`/suggestions/hide/${u._id}`, "POST"))}>
                      Hide
                    </button>
                  </>
                )}
              </Person>
            ))}
          </ul>
        </>
      )}

      {!loading && tab === "requests" && (
        <ul className="fs-list">
          {!requests.length && <li className="fs-empty">Koi request nahi hai.</li>}
          {requests.map((r) => (
            <Person key={r._id} user={r.from} subtitle={`@${r.from.username}`}>
              <button className="fs-btn primary" onClick={() => run(() => api(`/contacts/accept/${r._id}`, "POST"))}>
                Accept
              </button>
              <button className="fs-btn" onClick={() => run(() => api(`/contacts/decline/${r._id}`, "POST"))}>
                Decline
              </button>
            </Person>
          ))}
        </ul>
      )}

      {!loading && tab === "friends" && (
        <ul className="fs-list">
          {!friends.length && <li className="fs-empty">Abhi koi friend nahi hai.</li>}
          {friends.map((u) => (
            <Person key={u._id} user={u} subtitle={`@${u.username}`}>
              <button className="fs-btn danger" onClick={() => remove(u)}>
                Remove friend
              </button>
            </Person>
          ))}
        </ul>
      )}
    </div>
  );
}