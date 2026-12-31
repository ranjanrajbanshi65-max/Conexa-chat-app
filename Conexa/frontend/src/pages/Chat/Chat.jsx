import { useNavigate } from "react-router-dom";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Facebook,
  Mail,
  MessageCircle,
  Mic,
  Music2,
  Phone,
  Plus,
  Search,
  Send,
  Smartphone,
  UserPlus,
  Voicemail,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  getConversations,
  getMessages,
  sendMessage,
  markConversationRead,
  getOrCreateDirectConversation,
} from "../../services/chatService";
import SuggestionsPopup from "./SuggestionsPopup";

// ------------------------------------------------------------
// API helper (contacts, search, friend requests)
// ------------------------------------------------------------
const RAW_API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");
const API_URL = `${RAW_API}/api`;

const TOKEN_KEYS = ["token", "accessToken", "conexaToken", "conexa_token", "authToken", "jwt"];

const getToken = () => {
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

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
const COLORS = ["from-slate-500 to-slate-500"];

const idOf = (x) => String(x?._id || x?.id || (typeof x === "string" ? x : "") || "");

function personOf(u) {
  const x = u?.user || u?.contact || u?.friend || u || {};
  return {
    id: idOf(x),
    name:
      x.name ||
      x.fullName ||
      [x.firstName, x.lastName].filter(Boolean).join(" ") ||
      x.username ||
      "Unknown user",
    username: x.username || "",
    relation: x.relation || "none",
  };
}

function toList(data) {
  if (Array.isArray(data)) return data;
  return (
    data?.contacts ||
    data?.friends ||
    data?.requests ||
    data?.users ||
    data?.results ||
    data?.data ||
    []
  );
}

function convTitle(conv, myId) {
  if (conv?.type === "group") return { name: conv.name || "Group chat", username: "" };
  const parts = conv?.participants || [];
  const other = parts.find((p) => idOf(p) !== myId) || parts[0];
  return personOf(other);
}

function lastText(conv) {
  const m = conv?.lastMessage;
  if (!m) return "No messages yet";
  if (m.deletedForEveryone) return "Message deleted";
  if (m.type === "audio") return "Voice message";
  return m.text || "Attachment";
}

function formatTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function isUnread(conv, myId) {
  const m = conv?.lastMessage;
  if (!m) return false;
  if (idOf(m.sender) === myId) return false;
  return !(m.readBy || []).some((r) => idOf(r) === myId);
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const SpeechRecognitionAPI =
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

function Avatar({ name, size = "h-12 w-12" }) {
  const color = COLORS[(name.charCodeAt(0) || 0) % COLORS.length];
  return (
    <div
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${color} text-sm font-bold text-white`}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

// ------------------------------------------------------------
// Page
// ------------------------------------------------------------
export default function Chat() {
  const { user } = useAuth();
  const myId = idOf(user);

  // conversations
  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");
  const [filter, setFilter] = useState("");

  // open chat
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // voice
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  // popup (+)
  const [sheetOpen, setSheetOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [respondingId, setRespondingId] = useState("");
  const [peopleQuery, setPeopleQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [sentIds, setSentIds] = useState([]);
  const [requestingId, setRequestingId] = useState("");
  const [phone, setPhone] = useState("");
  const [sheetError, setSheetError] = useState("");
  const [sheetNotice, setSheetNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const bottomRef = useRef(null);
  const textRef = useRef("");
  const submitRef = useRef(null);
  const recogRef = useRef(null);
  const listeningRef = useRef(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelRecRef = useRef(false);
  const recTimerRef = useRef(null);

  const activeId = idOf(active);
  textRef.current = text;

  const inviteLink = `${window.location.origin}/register?ref=${encodeURIComponent(myId || "conexa")}`;
  const inviteMessage = `Hi! Join me on Conexa so we can chat. Create your account here: ${inviteLink}`;
  const encodedMessage = encodeURIComponent(inviteMessage);

  // ---------------- friends and requests ----------------
  const loadFriends = useCallback(async () => {
    try {
      const data = await api("/contacts");
      setContacts(toList(data).map(personOf).filter((p) => p.id));
    } catch {
      setContacts([]);
    }
    try {
      const data = await api("/contacts/requests");
      setRequests(
        toList(data).map((r) => ({ requestId: idOf(r), ...personOf(r.from || r) }))
      );
    } catch {
      setRequests([]);
    }
  }, []);

  useEffect(() => {
    loadFriends();
    const timer = setInterval(loadFriends, 15000);
    return () => clearInterval(timer);
  }, [loadFriends]);

  useEffect(() => {
    if (sheetOpen) loadFriends();
  }, [sheetOpen, loadFriends]);

  const respondRequest = async (r, action) => {
    try {
      setRespondingId(r.requestId);
      setSheetError("");
      await api(`/contacts/${action}/${r.requestId}`, "POST");
      await loadFriends();
    } catch (err) {
      setSheetError(err.message || "Something went wrong.");
    } finally {
      setRespondingId("");
    }
  };

  // After a friend signs up from an invite link, send the inviter a friend request.
  useEffect(() => {
    const ref = localStorage.getItem("conexa_ref");
    if (!ref || !myId) return;
    localStorage.removeItem("conexa_ref");
    if (ref === myId) return;
    api(`/contacts/request/${ref}`, "POST").catch(() => {});
  }, [myId]);

  // ---------------- conversations ----------------
  const loadConversations = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const list = await getConversations();
      setConversations(list);
      setListError("");
    } catch (err) {
      if (!silent) setListError(err.message || "Could not load conversations.");
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    const timer = setInterval(() => loadConversations(true), 8000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  const visibleConversations = useMemo(() => {
    const value = filter.trim().toLowerCase();
    if (!value) return conversations;
    return conversations.filter(
      (c) =>
        convTitle(c, myId).name.toLowerCase().includes(value) ||
        lastText(c).toLowerCase().includes(value)
    );
  }, [conversations, filter, myId]);

  // ---------------- messages ----------------
  const fetchMessages = useCallback(async (conversationId, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const list = await getMessages(conversationId);
      setMessages((current) => {
        if (current.some((m) => m.pending)) return current;
        if (
          current.length === list.length &&
          idOf(current[current.length - 1]) === idOf(list[list.length - 1])
        ) {
          return current;
        }
        return list;
      });
      setSendError("");
    } catch (err) {
      if (!silent) setSendError(err.message || "Could not load messages.");
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  const openConversation = useCallback(
    async (conv) => {
      const id = idOf(conv);
      setActive(conv);
      setMessages([]);
      setSendError("");
      await fetchMessages(id);
      try {
        await markConversationRead(id);
        loadConversations(true);
      } catch {
        /* ignore */
      }
    },
    [fetchMessages, loadConversations]
  );

  useEffect(() => {
    if (!activeId) return undefined;
    const timer = setInterval(() => fetchMessages(activeId, true), 6000);
    return () => clearInterval(timer);
  }, [activeId, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  // ---------------- sending text ----------------
  const submit = async (override) => {
    const value = (typeof override === "string" ? override : text).trim();
    if (!value || !activeId) return;

    const temp = {
      _id: `tmp-${Date.now()}-${Math.random()}`,
      text: value,
      sender: { _id: myId },
      createdAt: new Date().toISOString(),
      pending: true,
    };

    setMessages((m) => [...m, temp]);
    setText("");
    textRef.current = "";
    setSending(true);
    setSendError("");

    try {
      const saved = await sendMessage({ conversationId: activeId, text: value });
      setMessages((m) =>
        m.map((x) =>
          x._id === temp._id ? { ...saved, sender: saved.sender || { _id: myId } } : x
        )
      );
      loadConversations(true);
    } catch (err) {
      setMessages((m) => m.filter((x) => x._id !== temp._id));
      setText(value);
      setSendError(err.message || "Message failed to send.");
    } finally {
      setSending(false);
    }
  };
  submitRef.current = submit;

  // ---------------- voice typing (say "send" to send) ----------------
  const stopDictation = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    try {
      recogRef.current?.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const startDictation = () => {
    if (listeningRef.current) {
      stopDictation();
      return;
    }
    if (!SpeechRecognitionAPI) {
      setSendError("Voice typing is not supported in this browser. Use Chrome or Edge.");
      return;
    }

    const rec = new SpeechRecognitionAPI();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = navigator.language || "en-US";

    let base = textRef.current ? `${textRef.current.trim()} ` : "";
    const sendCommand =
      /\b(?:please\s+)?(?:send|sent)(?:\s+(?:the|this))?(?:\s+(?:message|massage))?[.!?]*$/i;

    rec.onresult = (event) => {
      let spoken = "";
      let lastFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        spoken += event.results[i][0].transcript;
        lastFinal = event.results[i].isFinal;
      }
      const combined = `${base}${spoken}`.replace(/\s+/g, " ").trim();

      if (lastFinal && sendCommand.test(combined)) {
        const cleaned = combined.replace(sendCommand, "").trim();
        textRef.current = "";
        setText("");
        submitRef.current(cleaned);
        try {
          rec.stop();
        } catch {
          /* ignore */
        }
        return;
      }

      textRef.current = combined;
      setText(combined);
    };

    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setSendError("Microphone permission is blocked. Allow it in the browser address bar.");
        listeningRef.current = false;
        setListening(false);
      }
    };

    rec.onend = () => {
      if (listeningRef.current) {
        base = textRef.current ? `${textRef.current.trim()} ` : "";
        try {
          rec.start();
        } catch {
          /* ignore */
        }
      } else {
        setListening(false);
      }
    };

    recogRef.current = rec;
    listeningRef.current = true;
    setListening(true);
    setSendError("");
    try {
      rec.start();
    } catch {
      /* ignore */
    }
  };

  // ---------------- voice messages (record and send audio) ----------------
  const sendVoice = async (dataUrl) => {
    if (!activeId) return;
    const temp = {
      _id: `tmp-${Date.now()}-${Math.random()}`,
      text: dataUrl,
      type: "audio",
      sender: { _id: myId },
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setMessages((m) => [...m, temp]);
    setSendError("");
    try {
      const saved = await sendMessage({ conversationId: activeId, text: dataUrl, type: "audio" });
      setMessages((m) =>
        m.map((x) =>
          x._id === temp._id ? { ...saved, sender: saved.sender || { _id: myId } } : x
        )
      );
      loadConversations(true);
    } catch (err) {
      setMessages((m) => m.filter((x) => x._id !== temp._id));
      setSendError(err.message || "Voice message failed to send.");
    }
  };

  const startRecording = async () => {
    if (recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setSendError("Voice messages are not supported in this browser.");
      return;
    }
    try {
      stopDictation();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      cancelRecRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(recTimerRef.current);
        setRecording(false);
        setRecSeconds(0);
        if (cancelRecRef.current || chunksRef.current.length === 0) return;

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => sendVoice(reader.result);
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => {
        setRecSeconds((s) => {
          if (s + 1 >= 90) recorderRef.current?.stop(); // 90 second limit
          return s + 1;
        });
      }, 1000);
    } catch {
      setSendError("Microphone permission is blocked. Allow it in the browser address bar.");
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRecRef.current = cancel;
    try {
      recorderRef.current?.stop();
    } catch {
      /* ignore */
    }
  };

  useEffect(
    () => () => {
      listeningRef.current = false;
      try {
        recogRef.current?.stop();
      } catch {
        /* ignore */
      }
      cancelRecRef.current = true;
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      clearInterval(recTimerRef.current);
    },
    []
  );

  // ---------------- popup: search ----------------
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const value = peopleQuery.trim();
    if (!value) {
      setSearchResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        setPeopleLoading(true);
        const data = await api(`/contacts/search?q=${encodeURIComponent(value)}`);
        setSearchResults(toList(data).map(personOf).filter((p) => p.id && p.id !== myId));
      } catch {
        setSearchResults([]);
      } finally {
        setPeopleLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [sheetOpen, peopleQuery, myId]);

  const closeSheet = () => {
    setSheetOpen(false);
    setPeopleQuery("");
    setSheetError("");
    setSheetNotice("");
  };

  const startChat = async (person) => {
    try {
      const conv = await getOrCreateDirectConversation(person.id);
      closeSheet();
      setConversations((list) =>
        list.some((c) => idOf(c) === idOf(conv)) ? list : [conv, ...list]
      );
      openConversation(conv);
    } catch (err) {
      closeSheet();
      setListError(err.message || "Could not start the chat.");
    }
  };

  // Sends a request. If that person already sent you one, the server accepts it.
  const sendFriendRequest = async (person) => {
    try {
      setRequestingId(person.id);
      setSheetError("");
      await api(`/contacts/request/${person.id}`, "POST");
      setSentIds((c) => [...c, person.id]);
      await loadFriends();
    } catch (err) {
      setSheetError(err.message || "Could not send the friend request.");
    } finally {
      setRequestingId("");
    }
  };

  // ---------------- popup: invites ----------------
  const copyText = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      setSheetError("Could not copy. Please copy the link manually.");
      return false;
    }
  };

  const copyLink = async () => {
    if (await copyText(inviteLink)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const openUrl = (url) => window.open(url, "_blank", "noopener,noreferrer");
  const digits = phone.replace(/[^\d]/g, "");

  const shareWhatsApp = () => {
    setSheetError("");
    setSheetNotice("");
    openUrl(
      digits
        ? `https://wa.me/${digits}?text=${encodedMessage}`
        : `https://wa.me/?text=${encodedMessage}`
    );
  };

  const shareFacebook = () => {
    setSheetError("");
    setSheetNotice("");
    openUrl(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        inviteLink
      )}&quote=${encodedMessage}`
    );
  };

  const shareTikTok = async () => {
    setSheetError("");
    if (await copyText(inviteMessage)) {
      setSheetNotice("Invite copied. Paste it in a TikTok message to your friend.");
      openUrl("https://www.tiktok.com/messages");
    }
  };

  const callPhone = () => {
    setSheetError("");
    if (!phone.trim()) {
      setSheetError("Enter a phone number or pick one from your phone contacts first.");
      return;
    }
    window.location.href = `tel:${phone.trim()}`;
  };

  const smsInvite = () => {
    setSheetError("");
    setSheetNotice("");
    window.location.href = `sms:${phone.trim()}?&body=${encodedMessage}`;
  };

  const emailInvite = () => {
    setSheetError("");
    setSheetNotice("");
    window.location.href = `mailto:?subject=${encodeURIComponent(
      "Join me on Conexa"
    )}&body=${encodedMessage}`;
  };

  const pickPhoneContact = async () => {
    setSheetError("");
    if (!("contacts" in navigator) || !("ContactsManager" in window)) {
      setSheetNotice(
        "Opening the phone contact list works on Android Chrome. Type the number instead."
      );
      return;
    }
    try {
      const picked = await navigator.contacts.select(["name", "tel"], { multiple: false });
      const number = picked?.[0]?.tel?.[0];
      if (number) {
        setPhone(number);
        setSheetNotice(
          `Selected ${picked[0]?.name?.[0] || number}. Choose how to reach them below.`
        );
      }
    } catch {
      /* user cancelled */
    }
  };

  const inviteOptions = [
    { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle size={20} />, color: "bg-emerald-500", action: shareWhatsApp },
    { id: "facebook", label: "Facebook", icon: <Facebook size={20} />, color: "bg-blue-600", action: shareFacebook },
    { id: "tiktok", label: "TikTok", icon: <Music2 size={20} />, color: "bg-slate-900", action: shareTikTok },
    { id: "call", label: "Call", icon: <Phone size={20} />, color: "bg-indigo-500", action: callPhone },
    { id: "sms", label: "SMS", icon: <Smartphone size={20} />, color: "bg-sky-500", action: smsInvite },
    { id: "email", label: "Email", icon: <Mail size={20} />, color: "bg-rose-500", action: emailInvite },
  ];

  const contactIds = useMemo(() => new Set(contacts.map((c) => c.id)), [contacts]);
  const activeTitle = active ? convTitle(active, myId) : null;

  // ---------------- render ----------------
  return (
    <div className="flex h-full min-h-0 w-full bg-white text-slate-900 dark:bg-[#0c1018] dark:text-white">
      {/* ================= CONVERSATION LIST ================= */}
      <section
        className={`${
          active ? "hidden lg:flex" : "flex"
        } cx-list min-h-0 w-full flex-col border-slate-200 dark:border-white/[0.06] lg:w-[360px] lg:shrink-0 lg:border-r`}
      >
        <div className="shrink-0 border-b border-slate-200 px-4 py-4 dark:border-white/[0.06]">
                   <div className="mb-3 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-tight">Messages</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSuggestOpen(true)}
                className="h-9 rounded-xl bg-indigo-50 px-3 text-xs font-semibold text-indigo-600"
              >
                Suggestions
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-label="New chat or add friends"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600"
              >
                <Plus size={18} />
                {requests.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {requests.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search conversations"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {requests.length > 0 && (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-indigo-50 p-3 text-left transition hover:bg-indigo-100 dark:bg-indigo-500/10"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500 text-white">
                <UserPlus size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold">
                  {requests.length} friend {requests.length === 1 ? "request" : "requests"}
                </span>
                <span className="block text-xs text-slate-400">Tap to accept or decline</span>
              </span>
            </button>
          )}

          {listError && (
            <div className="m-2 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              <span>{listError}</span>
              <button type="button" onClick={() => loadConversations()} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}

          {loadingList && (
            <p className="py-16 text-center text-sm text-slate-400">Loading conversations...</p>
          )}

          {!loadingList && !listError && visibleConversations.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-500 dark:bg-indigo-500/10">
                <MessageCircle size={24} />
              </div>
              <p className="text-sm font-semibold">
                {filter ? "No conversations match your search" : "No conversations yet"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {filter ? "Try a different search." : "Add friends, then start chatting."}
              </p>
                           {!filter && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    className="flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-600"
                  >
                    <UserPlus size={16} />
                    Add friends
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuggestOpen(true)}
                    className="rounded-xl border border-indigo-500 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-600"
                  >
                    Suggestions
                  </button>
                </div>
              )}
            </div>
          )}

          {visibleConversations.map((conv) => {
            const title = convTitle(conv, myId);
            const unread = isUnread(conv, myId);
            const selected = idOf(conv) === activeId;

            return (
              <button
                key={idOf(conv)}
                type="button"
                onClick={() => openConversation(conv)}
                className={`mb-1 flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${
                  selected
                    ? "bg-indigo-50 dark:bg-indigo-500/10"
                    : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                }`}
              >
                <Avatar name={title.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{title.name}</p>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatTime(conv.lastMessageAt || conv.updatedAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-xs ${
                        unread ? "font-semibold text-slate-700 dark:text-slate-200" : "text-slate-400"
                      }`}
                    >
                      {lastText(conv)}
                    </p>
                    {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= CONVERSATION THREAD ================= */}
      <section
        className={`${
          active ? "fixed inset-0 z-50 flex lg:static lg:z-auto" : "hidden lg:flex"
        } cx-thread min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-[#0c1018]`}
      >
        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 text-indigo-500 dark:bg-indigo-500/10">
              <MessageCircle size={28} />
            </div>
            <p className="text-sm font-semibold">Select a conversation</p>
            <p className="mt-1 text-xs text-slate-400">Choose a chat from the list to start messaging.</p>
          </div>
        ) : (
          <>
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 px-3 py-3 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  stopDictation();
                  setActive(null);
                }}
                aria-label="Back"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 dark:hover:bg-white/[0.05] lg:hidden"
              >
                <ArrowLeft size={19} />
              </button>
              <Avatar name={activeTitle.name} size="h-10 w-10" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{activeTitle.name}</p>
                {activeTitle.username && (
                  <p className="truncate text-xs text-slate-400">@{activeTitle.username}</p>
                )}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
              {loadingMsgs && (
                <p className="py-10 text-center text-sm text-slate-400">Loading messages...</p>
              )}

              {!loadingMsgs && messages.length === 0 && (
                <p className="py-10 text-center text-sm text-slate-400">No messages yet. Say hello!</p>
              )}

              <div className="space-y-1.5">
                {messages.map((m) => {
                  const mine = idOf(m.sender) === myId;
                  const deleted = m.deletedForEveryone;
                  const isAudio = m.type === "audio" && !deleted;

                  return (
                    <div key={idOf(m)} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                          mine
                            ? "rounded-br-md bg-indigo-500 text-white"
                            : "rounded-bl-md bg-slate-100 text-slate-800 dark:bg-white/[0.06] dark:text-slate-100"
                        } ${m.pending ? "opacity-60" : ""}`}
                      >
                        {isAudio ? (
                          <audio controls src={m.text} className="h-9 w-[200px] max-w-full" />
                        ) : (
                          <p className={`whitespace-pre-wrap break-words ${deleted ? "italic opacity-70" : ""}`}>
                            {deleted ? "This message was deleted" : m.text}
                          </p>
                        )}
                        <p
                          className={`mt-0.5 text-right text-[10px] ${
                            mine ? "text-white/70" : "text-slate-400"
                          }`}
                        >
                          {m.pending ? "Sending..." : formatTime(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div ref={bottomRef} />
            </div>

            {sendError && (
              <div className="mx-3 mb-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                {sendError}
              </div>
            )}

            {listening && (
              <p className="mx-3 mb-1 text-center text-[11px] font-medium text-rose-500">
                Listening... say "send" or "send the message" to send
              </p>
            )}

            <div className="shrink-0 border-t border-slate-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.06]">
              {recording ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => stopRecording(true)}
                    aria-label="Cancel recording"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-white/[0.05]"
                  >
                    <X size={18} />
                  </button>
                  <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-rose-50 px-4 text-sm font-semibold text-rose-600 dark:bg-rose-500/10">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                    Recording {mmss(recSeconds)}
                  </div>
                  <button
                    type="button"
                    onClick={() => stopRecording(false)}
                    aria-label="Send voice message"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600"
                  >
                    <Send size={18} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startDictation}
                    aria-label="Voice typing"
                    title="Voice typing (say 'send' to send)"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                      listening
                        ? "animate-pulse bg-rose-500 text-white"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300"
                    }`}
                  >
                    <Mic size={18} />
                  </button>

                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                    placeholder="Type a message"
                    className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
                  />

                  {text.trim() ? (
                    <button
                      type="button"
                      onClick={() => submit()}
                      disabled={sending}
                      aria-label="Send"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600 disabled:opacity-50"
                    >
                      <Send size={18} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startRecording}
                      aria-label="Record voice message"
                      title="Record a voice message"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-600"
                    >
                      <Voicemail size={18} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* ================= POPUP: ADD FRIENDS / NEW CHAT ================= */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={closeSheet}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl dark:bg-[#10141d] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.06]">
              <h3 className="text-base font-bold">Add friends</h3>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {sheetError && (
                <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                  {sheetError}
                </div>
              )}
              {sheetNotice && (
                <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {sheetNotice}
                </div>
              )}

              {/* Incoming friend requests */}
              {requests.length > 0 && (
                <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50 p-3 dark:border-indigo-500/10 dark:bg-indigo-500/5">
                  <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Friend requests ({requests.length})
                  </p>
                  {requests.map((r) => (
                    <div key={r.requestId} className="flex items-center gap-3 py-1.5">
                      <Avatar name={r.name} size="h-10 w-10" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{r.name}</p>
                        {r.username && (
                          <p className="truncate text-xs text-slate-400">@{r.username}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={respondingId === r.requestId}
                        onClick={() => respondRequest(r, "accept")}
                        className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={respondingId === r.requestId}
                        onClick={() => respondRequest(r, "decline")}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 disabled:opacity-50 dark:bg-white/[0.06] dark:text-slate-300"
                      >
                        Decline
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Search people on Conexa */}
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                  placeholder="Search people on Conexa"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-400 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
                />
              </div>

              {peopleQuery.trim() && (
                <div className="mt-3">
                  {peopleLoading && (
                    <p className="py-4 text-center text-sm text-slate-400">Searching...</p>
                  )}
                  {!peopleLoading && searchResults.length === 0 && (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No Conexa user found. Invite them below.
                    </p>
                  )}
                  {searchResults.map((p) => {
                    const isFriend = contactIds.has(p.id) || p.relation === "friend";
                    const sent = sentIds.includes(p.id) || p.relation === "sent";
                    const theyAsked = p.relation === "received";

                    return (
                      <div key={p.id} className="flex items-center gap-3 rounded-2xl p-2">
                        <Avatar name={p.name} size="h-10 w-10" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{p.name}</p>
                          {p.username && (
                            <p className="truncate text-xs text-slate-400">@{p.username}</p>
                          )}
                        </div>
                        {isFriend ? (
                          <button
                            type="button"
                            onClick={() => startChat(p)}
                            className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                          >
                            Message
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={sent || requestingId === p.id}
                            onClick={() => sendFriendRequest(p)}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                              sent
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                                : "bg-indigo-500 text-white hover:bg-indigo-600 disabled:opacity-50"
                            }`}
                          >
                            {sent ? <Check size={13} /> : <UserPlus size={13} />}
                            {sent
                              ? "Request sent"
                              : requestingId === p.id
                              ? "Sending..."
                              : theyAsked
                              ? "Accept"
                              : "Add friend"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Invite with social apps / phone */}
              <p className="mb-2 mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Invite a friend to Conexa
              </p>

              <div className="flex gap-2">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="Phone number with country code"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-400 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-white"
                />
                <button
                  type="button"
                  onClick={pickPhoneContact}
                  className="shrink-0 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300"
                >
                  Phone contacts
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {inviteOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                  >
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${item.color}`}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Invite link */}
              <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50 p-3 dark:border-indigo-500/10 dark:bg-indigo-500/5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Your invite link
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Your friend creates an account with this link and a friend request is sent to you.
                  After you accept, you can chat.
                </p>
                <div className="mt-2 flex gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs text-slate-500 dark:border-white/[0.06] dark:bg-[#0c1018] dark:text-slate-400">
                    {inviteLink}
                  </div>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              {/* Friends you can chat with */}
              <p className="mb-1 mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Your friends
              </p>
              {contacts.length === 0 ? (
                <p className="py-3 text-xs text-slate-400">
                  No friends yet. Once a request is accepted, they appear here.
                </p>
              ) : (
                contacts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => startChat(p)}
                    className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <Avatar name={p.name} size="h-10 w-10" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{p.name}</p>
                      {p.username && (
                        <p className="truncate text-xs text-slate-400">@{p.username}</p>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
            {suggestOpen && (
        <SuggestionsPopup onClose={() => setSuggestOpen(false)} onChanged={loadFriends} />
      )}
      
    </div>
  );
}