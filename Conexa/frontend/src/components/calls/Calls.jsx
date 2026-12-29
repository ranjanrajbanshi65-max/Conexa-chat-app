import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Phone,
  Video,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  PhoneOff,
  Mic,
  MicOff,
  VideoOff,
  Volume2,
  VolumeX,
  Search,
  X,
  PhoneCall,
  Trash2,
  ShieldBan,
  Star,
  Sparkles,
} from "lucide-react";
import { useSocket } from "../../context/SocketContext";

// Fixed: Clean base URL without duplicate /api
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = `${BASE_URL.replace(/\/+$/, "").replace(/\/api$/i, "")}/api`;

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
  for (const store of [localStorage, sessionStorage]) {
    for (const key of TOKEN_KEYS) {
      const value = store.getItem(key);
      if (value) return value.replace(/^"|"$/g, "");
    }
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

async function fetchContacts() {
  const token = getToken();
  const res = await fetch(`${API_URL}/contacts`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || "Could not load contacts");
  const list = Array.isArray(data) ? data : data.contacts || data.friends || [];
  return list.map((u) => ({
    id: u._id || u.id,
    name: u.name || u.fullName || u.username || "Unknown user",
    username: u.username || "",
  }));
}

const colorFor = (name) => COLORS[(name?.charCodeAt(0) || 0) % COLORS.length];

const pad = (n) => String(n).padStart(2, "0");
const formatDuration = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

const formatWhen = (ts) => {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now.getTime() - 86400000).toDateString() === d.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return time;
  if (yesterday) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
};

const now = Date.now();
const INITIAL_HISTORY = [
  { id: 3, name: "Michael Chen", mode: "voice", direction: "outgoing", missed: false, duration: 132, at: now - 26 * 3600e3 },
  { id: 4, name: "Conexa Team", mode: "video", direction: "outgoing", missed: false, duration: 1860, at: now - 50 * 3600e3 },
];

function Avatar({ name = "User", size = "md" }) {
  const sizes = {
    sm: "h-9 w-9 text-xs",
    md: "h-11 w-11 text-sm",
    xl: "h-24 w-24 text-3xl",
  };
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${colorFor(
        name
      )} font-bold text-white shadow-md ${sizes[size]}`}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

function IncomingCallModal({ call, onAccept, onReject, onBlock }) {
  if (!call) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fadeIn">
      <div className="flex w-full max-w-sm flex-col items-center rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#10141d] text-center border border-white/10">
        <div className="relative mb-4">
          <div className="absolute -inset-1 rounded-full bg-emerald-500 opacity-75 blur animate-pulse"></div>
          <div className="relative">
            <Avatar name={call.name} size="xl" />
          </div>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{call.name}</h2>
        <p className="mt-1 text-sm text-emerald-500 font-medium flex items-center gap-1.5 justify-center">
          <Sparkles size={14} /> Incoming {call.mode === "video" ? "Video" : "Voice"} Call...
        </p>

        <div className="mt-6 flex w-full justify-around gap-3">
          <button
            type="button"
            onClick={onReject}
            className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-rose-500 py-3 text-white transition hover:bg-rose-600 shadow-lg shadow-rose-500/30"
          >
            <PhoneOff size={20} />
            <span className="mt-1 text-xs font-semibold">Decline</span>
          </button>
          
          <button
            type="button"
            onClick={onBlock}
            className="flex flex-col items-center justify-center rounded-2xl bg-slate-100 px-4 py-3 text-slate-700 transition hover:bg-slate-200 dark:bg-white/10 dark:text-white"
            title="Block calls from this user"
          >
            <ShieldBan size={20} />
            <span className="mt-1 text-xs font-semibold">Block</span>
          </button>

          <button
            type="button"
            onClick={onAccept}
            className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-emerald-500 py-3 text-white transition hover:bg-emerald-600 shadow-lg shadow-emerald-500/30"
          >
            <Phone size={20} />
            <span className="mt-1 text-xs font-semibold">Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function CallScreen({ call, onEnd }) {
  const stage = call.status;
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const [camError, setCamError] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (stage !== "connected") return;
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);

  useEffect(() => {
    if (call?.mode !== "video") return;
    let cancelled = false;

    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => setCamError("Camera or Mic is blocked or unavailable."));

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [call?.mode]);

  const toggleCamera = () => {
    const next = !camOff;
    setCamOff(next);
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !next));
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
  };

  const statusText =
    stage === "ringing" ? "Ringing..." : formatDuration(seconds);

  const btn = (active) =>
    `flex h-14 w-14 items-center justify-center rounded-full transition shadow-lg ${
      active ? "bg-white text-slate-900" : "bg-white/10 text-white hover:bg-white/20 backdrop-blur-md"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0c1018] text-white select-none">
      {call?.mode === "video" && !camOff && !camError && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="absolute bottom-32 right-6 z-10 h-48 w-36 rounded-2xl border-2 border-white/20 bg-black object-cover shadow-2xl [transform:scaleX(-1)]"
        />
      )}

      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <Avatar name={call?.name} size="xl" />
        <h2 className="mt-5 text-3xl font-extrabold tracking-tight">{call?.name}</h2>
        <p className="mt-1 text-sm text-slate-400 font-medium">
          {call?.mode === "video" ? "Encrypted Video Call" : "Encrypted Voice Call"}
        </p>
        <p
          className={`mt-4 text-lg font-semibold px-4 py-1.5 rounded-full ${
            stage === "connected" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-white/5 text-slate-300"
          }`}
        >
          {statusText}
        </p>

        {call?.mode === "video" && camError && (
          <p className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-2 text-xs text-rose-300">
            {camError}
          </p>
        )}
      </div>

      <div className="flex items-center justify-center gap-5 px-6 pb-12">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute" : "Mute"}
          className={btn(muted)}
        >
          {muted ? <MicOff size={22} /> : <Mic size={22} />}
        </button>

        {call?.mode === "video" && (
          <button
            type="button"
            onClick={toggleCamera}
            aria-label={camOff ? "Turn camera on" : "Turn camera off"}
            className={btn(camOff)}
          >
            {camOff ? <VideoOff size={22} /> : <Video size={22} />}
          </button>
        )}

        <button
          type="button"
          onClick={() => setSpeakerOff((s) => !s)}
          aria-label={speakerOff ? "Speaker on" : "Speaker off"}
          className={btn(speakerOff)}
        >
          {speakerOff ? <VolumeX size={22} /> : <Volume2 size={22} />}
        </button>

        <button
          type="button"
          onClick={onEnd}
          aria-label="End call"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-500 text-white transition hover:bg-rose-600 shadow-xl shadow-rose-500/40"
        >
          <PhoneOff size={22} />
        </button>
      </div>
    </div>
  );
}

function Picker({ onClose, onCall }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    fetchContacts()
      .then(setContacts)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const list = useMemo(() => {
    const v = q.trim().toLowerCase();
    return contacts.filter(
      (c) =>
        !v ||
        c.name.toLowerCase().includes(v) ||
        c.username.toLowerCase().includes(v)
    );
  }, [contacts, q]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-sm flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-[#10141d] border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/[0.06]">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Start a call</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="p-4">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search friends"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-4 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {loading && <p className="py-8 text-center text-sm text-slate-400">Loading contacts...</p>}
          {error && <p className="px-3 py-6 text-center text-xs text-rose-500">{error}</p>}
          {!loading && !error && list.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-400">No contacts found.</p>
          )}
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition">
              <Avatar name={c.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{c.name}</p>
              </div>
              <button
                type="button"
                onClick={() => onCall(c.name, "voice", c.id)}
                aria-label={`Voice call ${c.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:text-indigo-500 hover:bg-indigo-50 dark:bg-white/[0.05] dark:text-slate-300 transition"
              >
                <Phone size={16} />
              </button>
              <button
                type="button"
                onClick={() => onCall(c.name, "video", c.id)}
                aria-label={`Video call ${c.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white hover:bg-indigo-600 transition shadow-md shadow-indigo-500/20"
              >
                <Video size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Calls() {
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem("conexa_call_history");
      return saved ? JSON.parse(saved) : INITIAL_HISTORY;
    } catch {
      return INITIAL_HISTORY;
    }
  });
  
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem("conexa_call_favorites_v2");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [blockedUsers, setBlockedUsers] = useState(() => {
    try {
      const saved = localStorage.getItem("conexa_blocked_users");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("conexa_call_history", JSON.stringify(history));
    } catch (err) {
      console.error("Failed to save call history", err);
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem("conexa_call_favorites_v2", JSON.stringify(favorites));
    } catch (err) {
      console.error("Failed to save favorites", err);
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem("conexa_blocked_users", JSON.stringify(blockedUsers));
    } catch (err) {
      console.error("Failed to save blocked users", err);
    }
  }, [blockedUsers]);

  const toggleFavorite = (name, e) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const list = useMemo(() => {
    const v = query.trim().toLowerCase();
    return history.filter(
      (h) =>
        (tab === "All" || tab === "Favorites" || h.missed) &&
        (tab !== "Favorites" || favorites.includes(h.name)) &&
        (!v || h.name?.toLowerCase().includes(v)) &&
        !blockedUsers.includes(h.name)
    );
  }, [history, tab, query, favorites, blockedUsers]);

  const missedCount = history.filter((h) => h.missed && !blockedUsers.includes(h.name)).length;

  const { socket } = useSocket();
  const [notice, setNotice] = useState("");
  // The current call, readable from socket listeners.
  const callRef = useRef(null);
  const blockedRef = useRef(blockedUsers);
  blockedRef.current = blockedUsers;

  // Closes the current call on this screen and saves it to history.
  const closeCall = useCallback(() => {
    const call = callRef.current;
    if (!call) return;
    callRef.current = null;

    const connected = Boolean(call.connectedAt);
    setHistory((h) => [
      {
        id: Date.now(),
        userId: call.userId,
        name: call.name,
        mode: call.mode,
        direction: call.isIncoming ? "incoming" : "outgoing",
        missed: call.isIncoming && !connected,
        duration: connected ? Math.floor((Date.now() - call.connectedAt) / 1000) : 0,
        at: Date.now(),
      },
      ...h,
    ]);
    setActiveCall(null);
    setIncomingCall(null);
  }, []);

  const hangUp = () => {
    socket?.emit("call:end", { callId: callRef.current?.callId });
    closeCall();
  };

  useEffect(() => {
    if (!socket) return;

    const onIncoming = ({ callId, from, name, mode }) => {
      if (callRef.current || blockedRef.current.includes(name)) {
        socket.emit("call:reject", { callId });
        return;
      }
      callRef.current = { callId, userId: from, name, mode, isIncoming: true };
      setShowPicker(false);
      setIncomingCall(callRef.current);
    };

    const onAccepted = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;
      callRef.current = { ...callRef.current, status: "connected", connectedAt: Date.now() };
      setActiveCall(callRef.current);
    };

    const onEnded = ({ callId, reason }) => {
      if (callRef.current?.callId !== callId) return;
      if (reason === "Answered elsewhere") {
        callRef.current = null;
        setIncomingCall(null);
        return;
      }
      setNotice(reason || "Call ended");
      closeCall();
    };

    const onDisconnect = () => closeCall();

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:ended", onEnded);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:ended", onEnded);
      socket.off("disconnect", onDisconnect);
      // Leaving the page hangs up.
      if (callRef.current) {
        socket.emit("call:end", { callId: callRef.current.callId });
        closeCall();
      }
    };
  }, [socket, closeCall]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const startCall = useCallback(
    async (name, mode, userId) => {
      setShowPicker(false);
      if (!socket?.connected) return setNotice("Not connected. Refresh and try again.");

      // Favorites and old history entries only have a name.
      let to = userId;
      if (!to) {
        const contacts = await fetchContacts().catch(() => []);
        to = contacts.find((c) => c.name === name)?.id;
      }
      if (!to) return setNotice(`${name} is not in your contacts`);
      if (callRef.current) return;

      const callId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      callRef.current = { callId, userId: to, name, mode, isIncoming: false, status: "ringing" };
      setActiveCall(callRef.current);

      socket.emit("call:invite", { callId, to, mode }, (res) => {
        if (res?.success || callRef.current?.callId !== callId) return;
        setNotice(res?.message || "Call failed");
        closeCall();
      });
    },
    [socket, closeCall]
  );

  const handleDeleteCall = (id, e) => {
    e.stopPropagation();
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const declineCall = () => {
    socket?.emit("call:reject", { callId: callRef.current?.callId });
    closeCall();
  };

  const handleBlockUser = (name) => {
    setBlockedUsers((prev) => [...prev, name]);
    declineCall();
  };

  const acceptCall = () => {
    if (!callRef.current) return;
    socket?.emit("call:accept", { callId: callRef.current.callId });
    callRef.current = { ...callRef.current, status: "connected", connectedAt: Date.now() };
    setActiveCall(callRef.current);
    setIncomingCall(null);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white dark:bg-[#0c1018]">
      <div className="shrink-0 border-b border-slate-200 px-5 py-4 dark:border-white/[0.06]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Calls</h1>
            <p className="mt-0.5 text-xs text-slate-400 font-medium">Encrypted voice and video communication</p>
          </div>
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="flex h-10 items-center gap-2 rounded-2xl bg-indigo-500 px-4 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-600 active:scale-95"
          >
            <PhoneCall size={16} />
            New call
          </button>
        </div>

        {favorites.length > 0 && (
          <div className="mb-4">
            <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2.5">Speed Dial Favorites</p>
            <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
              {favorites.map((favName) => (
                <div
                  key={favName}
                  onClick={() => startCall(favName, "video")}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group shrink-0"
                >
                  <div className="relative">
                    <Avatar name={favName} size="md" />
                    <div className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white dark:ring-[#0c1018]">
                      <Phone size={9} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 max-w-[64px] truncate group-hover:text-indigo-500 transition">
                    {favName.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search call logs"
            className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
          />
        </div>

        <div className="mt-3 flex gap-2">
          {["All", "Favorites", "Missed"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t 
                  ? "bg-indigo-500 text-white shadow-md shadow-indigo-500/20" 
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.04] dark:text-slate-400"
              }`}
            >
              {t}
              {t === "Missed" && missedCount > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {missedCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-1">
        {list.length === 0 && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-50 text-indigo-500 dark:bg-indigo-500/10">
              <Phone size={28} />
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">No call records found</p>
            <p className="mt-1 text-xs text-slate-400 max-w-xs">Your call history and speed dial favorites will appear here.</p>
          </div>
        )}

        {list.map((h) => {
          const isFav = favorites.includes(h.name);
          return (
            <div 
              key={h.id} 
              className="group flex items-center gap-3 rounded-2xl p-3 transition hover:bg-slate-50 dark:hover:bg-white/[0.03] border border-transparent hover:border-slate-100 dark:hover:border-white/[0.04]"
            >
              <div className="relative">
                <Avatar name={h.name} />
                <button
                  type="button"
                  onClick={(e) => toggleFavorite(h.name, e)}
                  aria-label="Toggle Favorite"
                  className={`absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-md dark:bg-[#10141d] transition ${
                    isFav ? "text-amber-400 scale-110" : "text-slate-300 hover:text-amber-400 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <Star size={12} fill={isFav ? "currentColor" : "none"} />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-bold text-slate-900 dark:text-white ${h.missed ? "text-rose-500 dark:text-rose-400" : ""}`}>
                  {h.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400 font-medium">
                  {h.missed ? <PhoneMissed size={14} className="text-rose-500 shrink-0" /> : h.direction === "incoming" ? <PhoneIncoming size={14} className="text-emerald-500 shrink-0" /> : <PhoneOutgoing size={14} className="text-indigo-500 shrink-0" />}
                  <span>{h.missed ? "Missed call" : `${h.direction === "incoming" ? "Incoming" : "Outgoing"} · ${formatDuration(h.duration)}`}</span>
                  <span>·</span>
                  <span>{formatWhen(h.at)}</span>
                </p>
              </div>
              
              <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100 transition">
                <button
                  type="button"
                  onClick={(e) => handleDeleteCall(h.id, e)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 transition"
                  title="Delete call record"
                >
                  <Trash2 size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => startCall(h.name, "voice", h.userId)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-white/[0.05] dark:text-slate-300 transition"
                  title="Voice call"
                >
                  <Phone size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => startCall(h.name, "video", h.userId)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white hover:bg-indigo-600 transition shadow-md shadow-indigo-500/20"
                  title="Video call"
                >
                  <Video size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {notice && (
        <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {notice}
        </p>
      )}

      {showPicker && <Picker onClose={() => setShowPicker(false)} onCall={startCall} />}

      {incomingCall && (
        <IncomingCallModal
          call={incomingCall}
          onAccept={acceptCall}
          onReject={declineCall}
          onBlock={() => handleBlockUser(incomingCall.name)}
        />
      )}

      {activeCall && <CallScreen key={activeCall.callId} call={activeCall} onEnd={hangUp} />}
    </div>
  );
}