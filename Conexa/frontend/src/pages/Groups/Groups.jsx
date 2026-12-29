import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  Image as ImageIcon,
  LoaderCircle,
  MessageCircle,
  Mic,
  MicOff,
  MoreVertical,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  UserPlus,
  Video,
  VideoOff,
  X,
} from "lucide-react";

import {
  api,
  getToken,
} from "../../lib/Api.js";

import {
  createGroupSocket,
} from "../../lib/groupSocket.js";

// ============================================================
// CONFIGURATION
// ============================================================

const MAX_MEMBERS = 6;
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
const MAX_PENDING_MEDIA = 10;
const MAX_VOICE_SECONDS = 300;

const RTC_CONFIGURATION = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

// Backend base URL. Use the same base your lib/Api.js uses,
// for example "http://localhost:5000/api". Falls back to "/api".
const API_BASE = import.meta.env.VITE_API_URL || "/api";
const API_ORIGIN = new URL(API_BASE, window.location.origin).origin;

// Optional. GIF search needs a free GIPHY key (developers.giphy.com).
const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY || "";

// ============================================================
// HELPERS
// ============================================================

function getId(value) {
  if (!value) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (value._id != null) return String(value._id);
  if (value.id != null) return String(value.id);
  if (value.userId != null) return String(value.userId);

  if (value.user && typeof value.user === "object") {
    return getId(value.user);
  }

  if (value.user != null) {
    return String(value.user);
  }

  return "";
}

function initials(name = "") {
  const words = String(name).trim().split(/\s+/).filter(Boolean);

  if (!words.length) return "U";

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function extractArray(value, keys = []) {
  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
    if (Array.isArray(value?.data?.[key])) return value.data[key];
  }

  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.results)) return value.results;

  return [];
}

function normalizeMember(raw = {}) {
  const person =
    raw.user && typeof raw.user === "object"
      ? raw.user
      : raw.contact && typeof raw.contact === "object"
        ? raw.contact
        : raw.friend && typeof raw.friend === "object"
          ? raw.friend
          : raw;

  const userId =
    getId(raw.userId) ||
    getId(raw.memberId) ||
    getId(raw.user) ||
    getId(person);

  const name =
    person.name || person.fullName || person.username || raw.name || "Conexa member";

  const role = String(raw.role || "member").toLowerCase();

  return {
    userId,
    name,
    username: person.username || "",
    email: person.email || "",
    avatar: person.avatar || person.profileImage || "",
    isOwner: role === "owner",
    role: ["owner", "admin"].includes(role) ? "Admin" : "Member",
  };
}

function normalizeFriend(raw = {}) {
  const person =
    raw.user && typeof raw.user === "object"
      ? raw.user
      : raw.contact && typeof raw.contact === "object"
        ? raw.contact
        : raw.friend && typeof raw.friend === "object"
          ? raw.friend
          : raw;

  const userId =
    getId(raw.userId) ||
    getId(raw.contactId) ||
    getId(raw.friendId) ||
    getId(raw.user) ||
    getId(raw.contact) ||
    getId(raw.friend) ||
    getId(person);

  const name =
    person.name || person.fullName || person.username || raw.name || "Conexa friend";

  return {
    userId,
    name,
    username: person.username || "",
    email: person.email || "",
    avatar: person.avatar || person.profileImage || "",
  };
}

function normalizeGroup(raw = {}) {
  const id = getId(raw);

  const members = (Array.isArray(raw.members) ? raw.members : [])
    .map(normalizeMember)
    .filter((member) => member.userId);

  return {
    ...raw,
    id,
    name: raw.name || "Untitled group",
    description: raw.description || "",
    maxMembers: Number(raw.maxMembers) || MAX_MEMBERS,
    members,
  };
}

function normalizeMessage(raw = {}) {
  const sender =
    raw.sender && typeof raw.sender === "object" ? raw.sender : null;

  const senderId =
    getId(raw.senderId) ||
    getId(sender) ||
    (typeof raw.sender === "string" ? raw.sender : "");

  const senderName =
    sender?.name ||
    sender?.fullName ||
    sender?.username ||
    raw.senderName ||
    "Conexa member";

  const rawDate = new Date(
    raw.createdAt || raw.updatedAt || raw.time || Date.now()
  );

  const safeDate = Number.isNaN(rawDate.getTime()) ? new Date() : rawDate;

  const id = getId(raw) || `${senderId}-${safeDate.getTime()}`;

  const attachment =
    raw.attachment && typeof raw.attachment === "object" && raw.attachment.url
      ? {
          url: String(raw.attachment.url),
          kind: raw.attachment.kind || raw.type || "image",
          mimeType: raw.attachment.mimeType || "",
          name: raw.attachment.name || "",
          duration: Number(raw.attachment.duration) || 0,
        }
      : null;

  return {
    id,
    senderId,
    sender: senderName,
    text: String(raw.content ?? raw.text ?? ""),
    attachment,
    type: raw.type || (attachment ? attachment.kind : "text"),
    createdAt: safeDate.toISOString(),
    time: safeDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    deleted: Boolean(raw.deleted),
  };
}

function resolveMediaUrl(url) {
  if (!url) return "";
  return /^https?:\/\//i.test(url) ? url : `${API_ORIGIN}${url}`;
}

function formatDuration(totalSeconds = 0) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function pickRecorderMimeType() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];

  return (
    candidates.find((type) =>
      window.MediaRecorder?.isTypeSupported?.(type)
    ) || ""
  );
}

function describeMediaError(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Allow camera or microphone permission in your browser.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera or microphone device was found.";
    case "NotReadableError":
      return "Camera or microphone is being used by another app.";
    default:
      return error?.message || "Something went wrong.";
  }
}

// Uploads one photo, video, GIF or voice note. Resolves with the
// attachment object returned by the backend: { url, kind, mimeType, name, size, duration }.
function uploadMedia(groupId, file, { duration = 0, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const token = getToken();
    const form = new FormData();

    form.append("file", file, file.name);

    if (duration) {
      form.append("duration", String(duration));
    }

    const xhr = new XMLHttpRequest();

    xhr.open("POST", `${API_BASE}/group-media/${groupId}/upload`);
    xhr.withCredentials = true;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};

      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }

      if (xhr.status >= 200 && xhr.status < 300 && data.success && data.attachment) {
        resolve(data.attachment);
        return;
      }

      reject(new Error(data.message || "Upload failed. Please try again."));
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading."));
    };

    xhr.send(form);
  });
}

// Socket actions that use acknowledgements must finish or time out.
function emitWithAck(socket, eventName, payload, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(
        new Error("The realtime connection is not connected. Check the backend.")
      );
      return;
    }

    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;

      settled = true;

      reject(new Error("The server did not respond. Please try again."));
    }, timeoutMs);

    socket.emit(eventName, payload, (response) => {
      if (settled) return;

      settled = true;
      window.clearTimeout(timer);

      if (!response?.success) {
        reject(new Error(response?.message || "The action failed."));
        return;
      }

      resolve(response);
    });
  });
}

// ============================================================
// SMALL COMPONENTS
// ============================================================

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <section
        className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>

            {subtitle && (
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        {children}
      </section>
    </div>
  );
}

// Menu row for the header popup. Uses a div with inline styles so
// global button CSS cannot change its colors.
function MenuItem({ icon: Icon, label, onClick, disabled = false, danger = false }) {
  const [hovered, setHovered] = useState(false);

  const color = danger ? "#fda4af" : "#f5f3ff";

  const hoverBackground = danger
    ? "rgba(244, 63, 94, 0.22)"
    : "rgba(255, 255, 255, 0.12)";

  const handleActivate = () => {
    if (!disabled && onClick) onClick();
  };

  return (
    <div
      role="menuitem"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={handleActivate}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleActivate();
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        width: "100%",
        boxSizing: "border-box",
        padding: "11px 16px",
        margin: 0,
        fontSize: "14px",
        fontWeight: 500,
        lineHeight: "20px",
        color,
        background: hovered && !disabled ? hoverBackground : "transparent",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        userSelect: "none",
        outline: "none",
      }}
    >
      <Icon size={17} strokeWidth={2} />
      <span>{label}</span>
    </div>
  );
}

// ============================================================
// GROUPS COMPONENT
// ============================================================

export default function Groups() {
  const [me, setMe] = useState(null);

  // True while we check whether the main app login can be used.
  const [checkingLogin, setCheckingLogin] = useState(() =>
    Boolean(getToken())
  );

  const [groups, setGroups] = useState([]);
  const [friends, setFriends] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);

  const [search, setSearch] = useState("");
  const [friendSearch, setFriendSearch] = useState("");
  const [messageText, setMessageText] = useState("");

  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [selectedFriendIds, setSelectedFriendIds] = useState([]);

  const [showCreate, setShowCreate] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showGif, setShowGif] = useState(false);

  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifUrlInput, setGifUrlInput] = useState("");

  const [pendingMedia, setPendingMedia] = useState([]);
  const [mediaUpload, setMediaUpload] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState(null);
  const [socketStatus, setSocketStatus] = useState("connecting");

  const [call, setCall] = useState(null);
  const [callInvite, setCallInvite] = useState(null);
  const [callError, setCallError] = useState("");

  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [remoteNames, setRemoteNames] = useState({});

  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  const [rootHeight, setRootHeight] = useState(null);

  // DOM refs
  const rootRef = useRef(null);
  const menuRef = useRef(null);
  const attachRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesScrollRef = useRef(null);

  // Socket and call refs
  const socketRef = useRef(null);
  const activeGroupRef = useRef(null);
  const callRef = useRef(null);
  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const pendingCandidatesRef = useRef(new Map());
  const toastTimeoutRef = useRef(null);
  const handleCallSignalRef = useRef(null);
  const handleParticipantJoinedRef = useRef(null);

  // Holds the ID of a group this user is deleting right now, so the
  // socket listener does not show a second "deleted" toast to the owner.
  const deletingGroupIdRef = useRef(null);

  // Voice recording refs
  const recorderRef = useRef(null);
  const recordChunksRef = useRef([]);
  const recordStartRef = useRef(0);
  const recordTimerRef = useRef(null);
  const discardRecordingRef = useRef(false);

  const myId = getId(me);
  const myName = me?.name || me?.fullName || me?.username || "Me";
  const hasUser = Boolean(me);

  // ----------------------------------------------------------
  // Load the logged-in user
  // ----------------------------------------------------------

  useEffect(() => {
    if (!checkingLogin) return;

    api("/auth/me")
      .then((response) => {
        if (response?.user) setMe(response.user);
      })
      .catch((error) => console.error("Could not load user:", error))
      .finally(() => setCheckingLogin(false));
  }, [checkingLogin]);

  // ----------------------------------------------------------
  // Keep refs in sync with state
  // ----------------------------------------------------------

  useEffect(() => {
    activeGroupRef.current = activeGroup;
  }, [activeGroup]);

  useEffect(() => {
    callRef.current = call;
  }, [call]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    if (
      localVideoRef.current &&
      localStream &&
      localVideoRef.current.srcObject !== localStream
    ) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, call, cameraOff]);

  // ----------------------------------------------------------
  // Fit the component to the space below the app header, so the
  // message composer is never pushed off the screen.
  // ----------------------------------------------------------

  useLayoutEffect(() => {
    const measure = () => {
      if (!rootRef.current) return;

      const top = rootRef.current.getBoundingClientRect().top;
      setRootHeight(Math.max(520, Math.floor(window.innerHeight - top)));
    };

    measure();
    window.addEventListener("resize", measure);

    return () => window.removeEventListener("resize", measure);
  }, [hasUser]);

  // Close the header menu or the attach menu on outside click.
  useEffect(() => {
    if (!showHeaderMenu && !showAttachMenu) return undefined;

    const handlePointerDown = (event) => {
      if (
        showHeaderMenu &&
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setShowHeaderMenu(false);
      }

      if (
        showAttachMenu &&
        attachRef.current &&
        !attachRef.current.contains(event.target)
      ) {
        setShowAttachMenu(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [showHeaderMenu, showAttachMenu]);

  // Keep the newest message in view.
  useEffect(() => {
    const node = messagesScrollRef.current;

    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages, activeGroup?.id]);

  // GIF search with a short debounce.
  useEffect(() => {
    if (!showGif || !GIPHY_API_KEY) return undefined;

    let cancelled = false;
    const query = gifQuery.trim();

    const timer = window.setTimeout(async () => {
      setGifLoading(true);

      try {
        const endpoint = query
          ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=24&rating=pg-13`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=24&rating=pg-13`;

        const response = await fetch(endpoint);
        const json = await response.json();

        if (cancelled) return;

        setGifResults(
          (json.data || [])
            .map((gif) => ({
              id: gif.id,
              title: gif.title || "GIF",
              preview:
                gif.images?.fixed_width_small?.url ||
                gif.images?.fixed_height_small?.url ||
                gif.images?.downsized?.url,
              url: gif.images?.downsized?.url || gif.images?.original?.url,
            }))
            .filter((gif) => gif.url && gif.preview)
        );
      } catch {
        if (!cancelled) setGifResults([]);
      } finally {
        if (!cancelled) setGifLoading(false);
      }
    }, query ? 400 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showGif, gifQuery]);

  // ----------------------------------------------------------
  // Notifications
  // ----------------------------------------------------------

  const showToast = useCallback((text, type = "success") => {
    setToast({ text, type });

    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  // ----------------------------------------------------------
  // Load groups and friends
  // ----------------------------------------------------------

  const loadGroups = useCallback(async () => {
    try {
      const response = await api("/groups");

      const list = extractArray(response, ["groups", "results"])
        .map(normalizeGroup)
        .filter((group) => group.id);

      setGroups(list);

      setActiveGroup((current) => {
        if (!current) return null;

        return list.find((group) => group.id === current.id) || null;
      });

      return list;
    } catch (error) {
      showToast(error.message || "Could not load groups.", "error");

      return [];
    }
  }, [showToast]);

  const loadFriends = useCallback(async () => {
    try {
      const response = await api("/contacts/friends");

      const list = extractArray(response, [
        "friends",
        "contacts",
        "users",
        "results",
      ])
        .map(normalizeFriend)
        .filter((friend) => friend.userId && friend.userId !== myId);

      setFriends(list);
    } catch (error) {
      console.error("Could not load Conexa friends:", error);

      setFriends([]);

      showToast(error.message || "Could not load your friends.", "error");
    }
  }, [myId, showToast]);

  useEffect(() => {
    if (!myId || !getToken()) return;

    loadGroups();
    loadFriends();
  }, [myId, loadGroups, loadFriends]);

  // ----------------------------------------------------------
  // WebRTC helpers
  // ----------------------------------------------------------

  const closePeerConnections = useCallback(() => {
    peerConnectionsRef.current.forEach((connection) => {
      try {
        connection.onicecandidate = null;
        connection.ontrack = null;
        connection.close();
      } catch {
        // A peer may already be closed.
      }
    });

    peerConnectionsRef.current.clear();
    pendingCandidatesRef.current.clear();

    setRemoteStreams({});
    setRemoteNames({});
  }, []);

  const stopLocalMedia = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    localStreamRef.current = null;

    setLocalStream(null);
    setMuted(false);
    setCameraOff(false);
  }, []);

  const sendSignal = useCallback((groupId, callId, toUserId, signal) => {
    const socket = socketRef.current;

    if (!socket?.connected) return;

    socket.emit("group:call:signal", {
      groupId,
      callId,
      toUserId,
      signal,
    });
  }, []);

  const ensurePeerConnection = useCallback(
    (peerId, callInfo) => {
      const remoteId = String(peerId);

      const existing = peerConnectionsRef.current.get(remoteId);

      if (existing) return existing;

      const connection = new RTCPeerConnection(RTC_CONFIGURATION);

      const stream = localStreamRef.current;

      if (stream) {
        stream.getTracks().forEach((track) => {
          connection.addTrack(track, stream);
        });
      }

      connection.onicecandidate = (event) => {
        if (!event.candidate) return;

        sendSignal(callInfo.groupId, callInfo.callId, remoteId, {
          candidate: event.candidate,
        });
      };

      connection.ontrack = (event) => {
        const streamFromPeer = event.streams?.[0];

        if (!streamFromPeer) return;

        setRemoteStreams((previous) => ({
          ...previous,
          [remoteId]: streamFromPeer,
        }));
      };

      connection.onconnectionstatechange = () => {
        if (
          ["failed", "closed", "disconnected"].includes(
            connection.connectionState
          )
        ) {
          setRemoteStreams((previous) => {
            const updated = { ...previous };
            delete updated[remoteId];
            return updated;
          });
        }
      };

      peerConnectionsRef.current.set(remoteId, connection);

      return connection;
    },
    [sendSignal]
  );

  const makeOffer = useCallback(
    async (peerId, callInfo) => {
      try {
        const connection = ensurePeerConnection(peerId, callInfo);

        if (connection.signalingState !== "stable") return;

        const offer = await connection.createOffer();

        await connection.setLocalDescription(offer);

        sendSignal(callInfo.groupId, callInfo.callId, String(peerId), {
          description: connection.localDescription,
        });
      } catch (error) {
        console.error("Could not create WebRTC offer:", error);

        showToast("Could not connect to a call participant.", "error");
      }
    },
    [ensurePeerConnection, sendSignal, showToast]
  );

  const handleCallSignal = useCallback(
    async (payload) => {
      const current = callRef.current;

      if (!current) return;

      if (
        String(payload?.groupId) !== current.groupId ||
        String(payload?.callId) !== current.callId
      ) {
        return;
      }

      const fromUserId = String(payload?.fromUserId || "");

      if (!fromUserId || fromUserId === myId) return;

      try {
        const connection = ensurePeerConnection(fromUserId, current);

        const signal = payload.signal || {};

        if (signal.description) {
          await connection.setRemoteDescription(
            new RTCSessionDescription(signal.description)
          );

          // Apply ICE candidates that arrived before the description.
          const pending = pendingCandidatesRef.current.get(fromUserId) || [];

          for (const candidate of pending) {
            try {
              await connection.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (error) {
              console.warn("Could not apply queued ICE candidate:", error.message);
            }
          }

          pendingCandidatesRef.current.delete(fromUserId);

          if (signal.description.type === "offer") {
            const answer = await connection.createAnswer();

            await connection.setLocalDescription(answer);

            sendSignal(current.groupId, current.callId, fromUserId, {
              description: connection.localDescription,
            });
          }
        }

        if (signal.candidate) {
          if (!connection.remoteDescription) {
            const pending = pendingCandidatesRef.current.get(fromUserId) || [];

            pending.push(signal.candidate);

            pendingCandidatesRef.current.set(fromUserId, pending);
          } else {
            await connection.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }
      } catch (error) {
        console.error("WebRTC signaling error:", error);

        showToast("A call connection failed. Check your network and permissions.", "error");
      }
    },
    [ensurePeerConnection, myId, sendSignal, showToast]
  );

  const handleParticipantJoined = useCallback(
    async (payload) => {
      const current = callRef.current;

      const participant = payload?.participant;
      const participantId = String(participant?.userId || "");

      if (!current || !participantId || participantId === myId) return;

      if (
        String(payload.groupId) !== current.groupId ||
        String(payload.callId) !== current.callId
      ) {
        return;
      }

      setRemoteNames((previous) => ({
        ...previous,
        [participantId]: participant.name || "Conexa member",
      }));

      // Existing call participants create the offer for the new participant.
      await makeOffer(participantId, current);
    },
    [makeOffer, myId]
  );

  useEffect(() => {
    handleCallSignalRef.current = handleCallSignal;
  }, [handleCallSignal]);

  useEffect(() => {
    handleParticipantJoinedRef.current = handleParticipantJoined;
  }, [handleParticipantJoined]);

  // ----------------------------------------------------------
  // Messages
  // ----------------------------------------------------------

  // Adds a message to the open chat. Duplicates are ignored, so a message
  // can arrive both from the socket broadcast and from the send ack.
  const appendMessage = useCallback((raw) => {
    if (!raw) return;

    const groupId = getId(raw.group) || getId(raw.groupId);

    if (groupId && groupId !== String(activeGroupRef.current?.id || "")) {
      return;
    }

    const normalized = normalizeMessage(raw);

    setMessages((previous) =>
      previous.some((item) => item.id === normalized.id)
        ? previous
        : [...previous, normalized]
    );
  }, []);

  // Uploads a file, then sends it as a chat message.
  const sendFileMessage = useCallback(
    async (groupId, file, { duration = 0, caption = "", onProgress } = {}) => {
      const attachment = await uploadMedia(groupId, file, {
        duration,
        onProgress,
      });

      const response = await emitWithAck(socketRef.current, "group:message", {
        groupId,
        type: attachment.kind,
        content: caption,
        attachment: {
          ...attachment,
          duration: attachment.duration || duration,
        },
      });

      appendMessage(response?.message);
    },
    [appendMessage]
  );

  const stopRecording = useCallback((discard) => {
    const recorder = recorderRef.current;

    if (!recorder) return;

    discardRecordingRef.current = discard;

    if (recorder.state !== "inactive") {
      recorder.stop();
    }
  }, []);

  // Stop voice recording automatically at the limit.
  useEffect(() => {
    if (recording && recordSeconds >= MAX_VOICE_SECONDS) {
      stopRecording(false);
    }
  }, [recording, recordSeconds, stopRecording]);

  // ----------------------------------------------------------
  // Socket lifecycle
  // ----------------------------------------------------------

  useEffect(() => {
    if (!myId || !getToken()) {
      setSocketStatus("disconnected");
      return undefined;
    }

    const socket = createGroupSocket();

    socketRef.current = socket;

    setSocketStatus("connecting");

    const onConnect = () => setSocketStatus("connected");

    const onDisconnect = () => setSocketStatus("disconnected");

    const onConnectError = (error) => {
      console.error("Conexa group socket error:", error.message);

      setSocketStatus("disconnected");
    };

    const onNewMessage = ({ message } = {}) => {
      appendMessage(message);
    };

    const onMessageDeleted = ({ groupId, messageId } = {}) => {
      if (String(groupId) !== String(activeGroupRef.current?.id || "")) {
        return;
      }

      setMessages((previous) =>
        previous.map((message) =>
          message.id === String(messageId)
            ? { ...message, text: "", attachment: null, deleted: true }
            : message
        )
      );
    };

    const onIncomingCall = (incoming) => {
      if (
        !incoming?.groupId ||
        !incoming?.callId ||
        String(incoming.fromUserId) === myId
      ) {
        return;
      }

      setCallInvite(incoming);
    };

    const onParticipantJoined = (payload) => {
      handleParticipantJoinedRef.current?.(payload);
    };

    const onSignal = (payload) => {
      handleCallSignalRef.current?.(payload);
    };

    const onParticipantLeft = ({ groupId, callId, userId } = {}) => {
      const current = callRef.current;
      const peerId = String(userId || "");

      if (
        !current ||
        current.groupId !== String(groupId) ||
        current.callId !== String(callId)
      ) {
        return;
      }

      const connection = peerConnectionsRef.current.get(peerId);

      if (connection) {
        try {
          connection.close();
        } catch {
          // Already closed.
        }

        peerConnectionsRef.current.delete(peerId);
      }

      pendingCandidatesRef.current.delete(peerId);

      setRemoteStreams((previous) => {
        const updated = { ...previous };
        delete updated[peerId];
        return updated;
      });

      setRemoteNames((previous) => {
        const updated = { ...previous };
        delete updated[peerId];
        return updated;
      });
    };

    const onCallEnded = ({ groupId, callId, message } = {}) => {
      const current = callRef.current;

      if (
        !current ||
        current.groupId !== String(groupId) ||
        current.callId !== String(callId)
      ) {
        return;
      }

      callRef.current = null;
      setCall(null);

      closePeerConnections();
      stopLocalMedia();

      if (message) {
        showToast(message);
      }
    };

    const onGroupDeleted = ({ groupId } = {}) => {
      const deletedId = String(groupId || "");

      if (!deletedId) return;

      // Remove the group from the list for every member.
      setGroups((previous) =>
        previous.filter((group) => group.id !== deletedId)
      );

      // Drop a pending call invite from this group.
      setCallInvite((invite) =>
        invite && String(invite.groupId) === deletedId ? null : invite
      );

      // If this group is open, close it.
      if (String(activeGroupRef.current?.id || "") === deletedId) {
        setActiveGroup(null);
        setShowDeleteConfirm(false);

        if (deletingGroupIdRef.current !== deletedId) {
          showToast("This group was deleted.", "error");
        }
      }

      // End a live call that belongs to this group.
      if (String(callRef.current?.groupId || "") === deletedId) {
        callRef.current = null;
        setCall(null);

        closePeerConnections();
        stopLocalMedia();
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    socket.on("group:new-message", onNewMessage);
    socket.on("group:message:deleted", onMessageDeleted);

    socket.on("group:call:incoming", onIncomingCall);
    socket.on("group:call:participant-joined", onParticipantJoined);
    socket.on("group:call:signal", onSignal);
    socket.on("group:call:participant-left", onParticipantLeft);
    socket.on("group:call:ended", onCallEnded);
    socket.on("group:deleted", onGroupDeleted);

    // Delay the first connect by one tick. React Strict Mode runs an extra
    // setup/cleanup cycle in development, and this lets the first cleanup
    // cancel its pending connection. groupSocket.js should use autoConnect: false.
    const connectTimer = window.setTimeout(() => {
      if (socketRef.current === socket && !socket.connected) {
        socket.connect();
      }
    }, 0);

    return () => {
      window.clearTimeout(connectTimer);

      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);

      socket.off("group:new-message", onNewMessage);
      socket.off("group:message:deleted", onMessageDeleted);

      socket.off("group:call:incoming", onIncomingCall);
      socket.off("group:call:participant-joined", onParticipantJoined);
      socket.off("group:call:signal", onSignal);
      socket.off("group:call:participant-left", onParticipantLeft);
      socket.off("group:call:ended", onCallEnded);
      socket.off("group:deleted", onGroupDeleted);

      // This component owns its socket instance.
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [myId, appendMessage, closePeerConnections, stopLocalMedia, showToast]);

  // ----------------------------------------------------------
  // Join the open group and load its chat history
  // ----------------------------------------------------------

  useEffect(() => {
    const socket = socketRef.current;
    const groupId = activeGroup?.id;

    if (!groupId) {
      setMessages([]);
      return undefined;
    }

    if (!socket || !socket.connected || socketStatus !== "connected") {
      return undefined;
    }

    let cancelled = false;

    const joinGroup = async () => {
      try {
        await emitWithAck(socket, "group:join", { groupId });

        const history = await emitWithAck(socket, "group:history:load", {
          groupId,
          limit: 100,
        });

        if (cancelled) return;

        const loadedMessages = extractArray(history, [
          "messages",
          "results",
        ]).map(normalizeMessage);

        // Keep live messages that arrived while the history was loading.
        setMessages((previous) => {
          const merged = new Map();

          loadedMessages.forEach((message) => {
            merged.set(message.id, message);
          });

          previous.forEach((message) => {
            merged.set(message.id, message);
          });

          return [...merged.values()].sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
          );
        });
      } catch (error) {
        if (!cancelled) {
          showToast(error.message || "Could not open group chat.", "error");
        }
      }
    };

    joinGroup();

    return () => {
      cancelled = true;

      if (socket.connected) {
        socket.emit("group:leave", { groupId });
      }
    };
  }, [activeGroup?.id, socketStatus, showToast]);

  // ----------------------------------------------------------
  // Unmount cleanup
  // ----------------------------------------------------------

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }

      window.clearInterval(recordTimerRef.current);

      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        discardRecordingRef.current = true;
        recorderRef.current.stop();
      }

      const current = callRef.current;
      const socket = socketRef.current;

      if (current && socket?.connected) {
        const eventName =
          String(current.hostId) === myId
            ? "group:call:end"
            : "group:call:leave";

        socket.emit(eventName, {
          groupId: current.groupId,
          callId: current.callId,
        });
      }

      peerConnectionsRef.current.forEach((connection) => {
        try {
          connection.close();
        } catch {
          // Already closed.
        }
      });

      peerConnectionsRef.current.clear();
      pendingCandidatesRef.current.clear();

      localStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
    };
  }, [myId]);

  // ----------------------------------------------------------
  // Derived data
  // ----------------------------------------------------------

  const currentMemberIds = useMemo(
    () =>
      new Set((activeGroup?.members || []).map((member) => member.userId)),
    [activeGroup]
  );

  const isOwner = useMemo(
    () =>
      Boolean(
        activeGroup?.members.some(
          (member) => member.userId === myId && member.isOwner
        )
      ),
    [activeGroup, myId]
  );

  const filteredGroups = useMemo(() => {
    const query = search.toLowerCase().trim();

    return groups.filter((group) =>
      group.name.toLowerCase().includes(query)
    );
  }, [groups, search]);

  const createFriendChoices = useMemo(() => {
    const query = friendSearch.toLowerCase().trim();

    return friends.filter((friend) => {
      const searchable =
        `${friend.name} ${friend.username} ${friend.email}`.toLowerCase();

      return searchable.includes(query);
    });
  }, [friends, friendSearch]);

  const availableFriends = useMemo(() => {
    const query = friendSearch.toLowerCase().trim();

    return friends.filter((friend) => {
      if (currentMemberIds.has(friend.userId)) return false;

      const searchable =
        `${friend.name} ${friend.username} ${friend.email}`.toLowerCase();

      return searchable.includes(query);
    });
  }, [friends, currentMemberIds, friendSearch]);

  const showSend = Boolean(messageText.trim()) || pendingMedia.length > 0;

  // ----------------------------------------------------------
  // Create a group
  // ----------------------------------------------------------

  const handleCreateGroup = async (event) => {
    event.preventDefault();

    if (!groupName.trim() || loading) return;

    if (selectedFriendIds.length + 1 > MAX_MEMBERS) {
      showToast(`A group can contain at most ${MAX_MEMBERS} members.`, "error");
      return;
    }

    setLoading(true);

    try {
      const response = await api("/groups", {
        method: "POST",
        body: {
          name: groupName.trim(),
          description: groupDescription.trim(),
        },
      });

      const created =
        response?.group || response?.data?.group || response?.data || response;

      let createdId = getId(created);

      if (!createdId) {
        const refreshed = await loadGroups();

        createdId =
          refreshed.find((group) => group.name === groupName.trim())?.id || "";
      }

      if (!createdId) {
        throw new Error(
          "The group was created, but the server did not return its ID."
        );
      }

      if (selectedFriendIds.length) {
        await api(`/group-feature/${createdId}/members`, {
          method: "POST",
          body: { userIds: selectedFriendIds },
        });
      }

      const refreshedGroups = await loadGroups();

      const newGroup =
        refreshedGroups.find((group) => group.id === createdId) ||
        normalizeGroup({
          ...created,
          id: createdId,
          name: groupName.trim(),
          description: groupDescription.trim(),
        });

      setActiveGroup(newGroup);

      setGroupName("");
      setGroupDescription("");
      setFriendSearch("");
      setSelectedFriendIds([]);
      setShowCreate(false);

      await loadFriends();

      showToast("Group created successfully.");
    } catch (error) {
      showToast(error.message || "Could not create the group.", "error");

      await loadGroups();
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------------
  // Add members
  // ----------------------------------------------------------

  const handleAddMembers = async (event) => {
    event.preventDefault();

    if (!activeGroup || !selectedFriendIds.length || loading) return;

    if (
      activeGroup.members.length + selectedFriendIds.length >
      activeGroup.maxMembers
    ) {
      showToast(
        `This group can contain only ${activeGroup.maxMembers} members.`,
        "error"
      );
      return;
    }

    setLoading(true);

    try {
      await api(`/group-feature/${activeGroup.id}/members`, {
        method: "POST",
        body: { userIds: selectedFriendIds },
      });

      const refreshed = await loadGroups();

      const updatedGroup =
        refreshed.find((group) => group.id === activeGroup.id) || activeGroup;

      setActiveGroup(updatedGroup);

      await loadFriends();

      setSelectedFriendIds([]);
      setFriendSearch("");
      setShowAddMembers(false);

      showToast("Friends added to the group.");
    } catch (error) {
      showToast(error.message || "Could not add those friends.", "error");
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------------
  // Composer: text
  // ----------------------------------------------------------

  const sendText = async () => {
    const content = messageText.trim();
    const group = activeGroup;

    if (!content || !group || sending) return;

    if (!socketRef.current?.connected) {
      showToast("The chat is disconnected. Reconnecting…", "error");
      return;
    }

    setSending(true);

    try {
      const response = await emitWithAck(socketRef.current, "group:message", {
        groupId: group.id,
        type: "text",
        content,
      });

      appendMessage(response?.message);
      setMessageText("");
    } catch (error) {
      showToast(error.message || "Message could not be sent.", "error");
    } finally {
      setSending(false);
    }
  };

  const handleComposerSubmit = (event) => {
    event.preventDefault();

    if (pendingMedia.length > 0) {
      sendPendingMedia();
      return;
    }

    sendText();
  };

  // ----------------------------------------------------------
  // Composer: photos and videos
  // ----------------------------------------------------------

  const handleFilesPicked = (event) => {
    const files = Array.from(event.target.files || []);

    event.target.value = "";
    setShowAttachMenu(false);

    if (!files.length) return;

    const accepted = [];

    for (const file of files) {
      if (!/^(image|video)\//.test(file.type)) {
        showToast(`${file.name} is not a photo or video.`, "error");
        continue;
      }

      if (file.size > MAX_MEDIA_BYTES) {
        showToast(`${file.name} is larger than 50 MB.`, "error");
        continue;
      }

      accepted.push(file);
    }

    const room = MAX_PENDING_MEDIA - pendingMedia.length;

    if (accepted.length > room) {
      showToast(`You can send up to ${MAX_PENDING_MEDIA} items at once.`, "error");
    }

    const next = accepted.slice(0, Math.max(0, room)).map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
      file,
      kind: file.type.startsWith("video/") ? "video" : "image",
      previewUrl: URL.createObjectURL(file),
    }));

    if (next.length) {
      setPendingMedia((current) => [...current, ...next]);
    }
  };

  const removePendingMedia = (id) => {
    const item = pendingMedia.find((media) => media.id === id);

    if (item) {
      URL.revokeObjectURL(item.previewUrl);
    }

    setPendingMedia((current) => current.filter((media) => media.id !== id));
  };

  const sendPendingMedia = async () => {
    const group = activeGroup;

    if (!group || mediaBusy) return;

    if (!socketRef.current?.connected) {
      showToast("The chat is disconnected. Reconnecting…", "error");
      return;
    }

    const caption = messageText.trim();
    const queue = [...pendingMedia];

    setMediaBusy(true);

    try {
      for (let index = 0; index < queue.length; index += 1) {
        const item = queue[index];

        setMediaUpload({ index: index + 1, total: queue.length, percent: 0 });

        await sendFileMessage(group.id, item.file, {
          caption: index === 0 ? caption : "",
          onProgress: (percent) =>
            setMediaUpload((current) =>
              current ? { ...current, percent } : current
            ),
        });

        URL.revokeObjectURL(item.previewUrl);

        setPendingMedia((current) =>
          current.filter((media) => media.id !== item.id)
        );

        if (index === 0 && caption) {
          setMessageText("");
        }
      }
    } catch (error) {
      showToast(error.message || "Could not send media.", "error");
    } finally {
      setMediaBusy(false);
      setMediaUpload(null);
    }
  };

  // ----------------------------------------------------------
  // Composer: GIFs
  // ----------------------------------------------------------

  const sendGif = async (url, title = "GIF") => {
    const group = activeGroup;

    if (!group) return;

    if (!/^https:\/\//i.test(url)) {
      showToast("Please use a valid https GIF link.", "error");
      return;
    }

    setSending(true);

    try {
      const response = await emitWithAck(socketRef.current, "group:message", {
        groupId: group.id,
        type: "gif",
        content: "",
        attachment: {
          url,
          kind: "gif",
          mimeType: "image/gif",
          name: title,
        },
      });

      appendMessage(response?.message);

      setShowGif(false);
      setGifQuery("");
      setGifUrlInput("");
    } catch (error) {
      showToast(error.message || "GIF could not be sent.", "error");
    } finally {
      setSending(false);
    }
  };

  // ----------------------------------------------------------
  // Composer: voice messages
  // ----------------------------------------------------------

  const startRecording = async () => {
    const group = activeGroup;

    if (!group || recording || mediaBusy) return;

    if (!socketRef.current?.connected) {
      showToast("The chat is disconnected. Reconnecting…", "error");
      return;
    }

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === "undefined"
    ) {
      showToast(
        "Voice messages need HTTPS or localhost and a modern browser.",
        "error"
      );
      return;
    }

    let stream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      showToast(describeMediaError(error), "error");
      return;
    }

    const mimeType = pickRecorderMimeType();
    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType } : undefined
    );

    recordChunksRef.current = [];
    discardRecordingRef.current = false;
    recordStartRef.current = Date.now();

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());

      window.clearInterval(recordTimerRef.current);

      recorderRef.current = null;

      setRecording(false);
      setRecordSeconds(0);

      const chunks = recordChunksRef.current;

      recordChunksRef.current = [];

      if (discardRecordingRef.current || chunks.length === 0) return;

      const duration = Math.max(
        1,
        Math.round((Date.now() - recordStartRef.current) / 1000)
      );

      const blob = new Blob(chunks, {
        type: recorder.mimeType || "audio/webm",
      });

      const extension = blob.type.includes("ogg")
        ? "ogg"
        : blob.type.includes("mp4")
          ? "m4a"
          : "webm";

      const file = new File([blob], `voice-${Date.now()}.${extension}`, {
        type: blob.type,
      });

      setMediaBusy(true);

      try {
        await sendFileMessage(group.id, file, { duration });
      } catch (error) {
        showToast(error.message || "Voice message could not be sent.", "error");
      } finally {
        setMediaBusy(false);
      }
    };

    recorderRef.current = recorder;

    recorder.start(250);

    setRecording(true);
    setRecordSeconds(0);

    recordTimerRef.current = window.setInterval(() => {
      setRecordSeconds((seconds) => seconds + 1);
    }, 1000);
  };

  // ----------------------------------------------------------
  // Delete a message
  // ----------------------------------------------------------

  const handleDeleteMessage = async (message) => {
    if (!activeGroup || !message) return;

    try {
      await emitWithAck(socketRef.current, "group:message:delete", {
        groupId: activeGroup.id,
        messageId: message.id,
      });
    } catch (error) {
      showToast(error.message || "Could not delete the message.", "error");
    }
  };

  // ----------------------------------------------------------
  // Voice and video calls
  // ----------------------------------------------------------

  const startCall = async (type) => {
    const group = activeGroup;

    if (!group || callRef.current) return;

    if (!socketRef.current?.connected) {
      showToast(
        "Realtime connection is not ready. Please wait and try again.",
        "error"
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Calls need HTTPS or localhost.", "error");
      return;
    }

    setCallError("");

    let stream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });

      localStreamRef.current = stream;
      setLocalStream(stream);

      const response = await emitWithAck(socketRef.current, "group:call:start", {
        groupId: group.id,
        type,
      });

      if (!response?.callId) {
        throw new Error("The server did not return a call ID.");
      }

      const callInfo = {
        groupId: String(group.id),
        callId: String(response.callId),
        type,
        hostId: myId,
        groupName: group.name,
      };

      callRef.current = callInfo;
      setCall(callInfo);

      setMuted(false);
      setCameraOff(false);

      showToast(`${type === "video" ? "Video" : "Voice"} call started.`);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());

      localStreamRef.current = null;
      setLocalStream(null);

      const message = describeMediaError(error);

      setCallError(message);
      showToast(message, "error");
    }
  };

  const declineCall = () => {
    const invite = callInvite;

    if (invite && socketRef.current?.connected) {
      socketRef.current.emit("group:call:decline", {
        groupId: String(invite.groupId),
        callId: String(invite.callId),
      });
    }

    setCallInvite(null);
  };

  const acceptCall = async () => {
    const invite = callInvite;

    if (!invite || callRef.current) return;

    const groupId = String(invite.groupId);

    const group = groups.find((item) => item.id === groupId);

    if (!group) {
      showToast("This group is not available in your account.", "error");
      setCallInvite(null);
      return;
    }

    if (!socketRef.current?.connected) {
      showToast("Realtime connection is not ready.", "error");
      return;
    }

    setCallError("");

    const type = invite.callType || invite.type || "voice";

    let stream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });

      localStreamRef.current = stream;
      setLocalStream(stream);

      const callInfo = {
        groupId,
        callId: String(invite.callId),
        type,
        hostId: String(invite.fromUserId),
        groupName: group.name,
      };

      // Set before joining, so offers that arrive right after the join are not dropped.
      callRef.current = callInfo;
      setCall(callInfo);
      setActiveGroup(group);

      const response = await emitWithAck(socketRef.current, "group:call:join", {
        groupId,
        callId: callInfo.callId,
      });

      for (const participant of response?.participants || []) {
        if (!participant?.userId) continue;

        setRemoteNames((previous) => ({
          ...previous,
          [String(participant.userId)]: participant.name || "Conexa member",
        }));
      }

      setCallInvite(null);
      setMuted(false);
      setCameraOff(false);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());

      localStreamRef.current = null;
      setLocalStream(null);

      callRef.current = null;
      setCall(null);

      const message = describeMediaError(error);

      setCallError(message);
      showToast(message, "error");
    }
  };

  const leaveCall = async () => {
    const current = callRef.current;

    if (!current) return;

    const socket = socketRef.current;

    if (socket?.connected) {
      const isHost = String(current.hostId) === myId;

      try {
        await emitWithAck(socket, isHost ? "group:call:end" : "group:call:leave", {
          groupId: current.groupId,
          callId: current.callId,
        });
      } catch (error) {
        console.warn(
          "Could not notify the server that the call ended:",
          error.message
        );
      }
    }

    callRef.current = null;
    setCall(null);

    closePeerConnections();
    stopLocalMedia();

    setCallError("");
  };

  const toggleMute = () => {
    const nextMuted = !muted;

    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });

    setMuted(nextMuted);
  };

  const toggleCamera = () => {
    const nextCameraOff = !cameraOff;

    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !nextCameraOff;
    });

    setCameraOff(nextCameraOff);
  };

  // ----------------------------------------------------------
  // Delete group (owner only)
  // ----------------------------------------------------------

  const handleDeleteGroup = async () => {
    if (!activeGroup || deleting) return;

    const groupId = activeGroup.id;

    setDeleting(true);
    deletingGroupIdRef.current = groupId;

    try {
      // If a call is running in this group, end it first.
      if (callRef.current?.groupId === groupId) {
        await leaveCall();
      }

      await api(`/groups/${groupId}`, {
        method: "DELETE",
      });

      setGroups((previous) => previous.filter((group) => group.id !== groupId));

      setActiveGroup(null);
      setShowDeleteConfirm(false);

      showToast("Group deleted.");
    } catch (error) {
      deletingGroupIdRef.current = null;

      showToast(error.message || "Could not delete the group.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // ----------------------------------------------------------
  // Message bubble content
  // ----------------------------------------------------------

  const renderMessageBody = (message) => {
    if (message.deleted) {
      return (
        <p className="text-sm italic text-slate-500">This message was deleted</p>
      );
    }

    const media = message.attachment;
    const kind = message.type !== "text" ? message.type : "text";
    const url = resolveMediaUrl(media?.url);

    return (
      <>
        {media && url && kind === "image" && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-xl"
          >
            <img
              src={url}
              alt={media.name || "Photo"}
              loading="lazy"
              className="max-h-80 w-full min-w-[180px] object-cover"
            />
          </a>
        )}

        {media && url && kind === "gif" && (
          <img
            src={url}
            alt={media.name || "GIF"}
            loading="lazy"
            className="max-h-72 w-full rounded-xl object-cover"
          />
        )}

        {media && url && kind === "video" && (
          <video
            src={url}
            controls
            preload="metadata"
            className="max-h-80 w-full rounded-xl bg-black"
          />
        )}

        {media && url && kind === "audio" && (
          <div className="flex min-w-[220px] items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <Mic size={16} />
            </span>

            <audio
              src={url}
              controls
              preload="metadata"
              className="h-9 w-full max-w-[240px]"
            />
          </div>
        )}

        {message.text && (
          <p
            className={`whitespace-pre-wrap break-words text-sm leading-5 ${
              media && url ? "mt-2" : ""
            }`}
          >
            {message.text}
          </p>
        )}
      </>
    );
  };

  // ==========================================================
  // EARLY RETURNS (all hooks are declared above this point)
  // ==========================================================

  if (!me && checkingLogin) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading groups...
      </div>
    );
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Users size={28} />
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            Log in to Conexa first
          </h1>

          <p className="text-sm text-slate-500">
            Groups uses the same account as your Conexa profile.
          </p>

          <button
            type="button"
            onClick={() => window.location.assign("/login")}
            className="w-full rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Go to login
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // Call interface
  // ----------------------------------------------------------

  const callView = call && (
    <div className="fixed inset-0 z-[70] flex flex-col bg-slate-950 text-white">
      <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/20 p-2 text-emerald-300">
            {call.type === "video" ? <Video size={20} /> : <Phone size={20} />}
          </div>

          <div>
            <h2 className="font-bold">{call.groupName || "Group call"}</h2>

            <p className="text-xs text-slate-400">Live {call.type} call</p>
          </div>
        </div>

        <button
          type="button"
          onClick={leaveCall}
          className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold hover:bg-rose-500"
        >
          <PhoneOff size={16} className="mr-2 inline" />
          Leave call
        </button>
      </header>

      {callError && (
        <div className="mx-4 mt-3 rounded-xl bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {callError}
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 content-center gap-4 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative min-h-48 overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
          {call.type === "video" && !cameraOff ? (
            <video
              ref={(element) => {
                localVideoRef.current = element;

                if (
                  element &&
                  localStream &&
                  element.srcObject !== localStream
                ) {
                  element.srcObject = localStream;
                }
              }}
              autoPlay
              muted
              playsInline
              className="h-full min-h-48 w-full object-cover"
            />
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-xl font-bold">
                {initials(myName)}
              </div>

              <span className="text-sm">
                {myName}
                {cameraOff ? " · Camera off" : " · You"}
              </span>
            </div>
          )}

          <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2 py-1 text-xs">
            {myName} (You)
          </span>
        </div>

        {Object.entries(remoteStreams).map(([userId, stream]) => (
          <div
            key={userId}
            className="relative min-h-48 overflow-hidden rounded-2xl border border-white/10 bg-slate-900"
          >
            {call.type === "video" ? (
              <video
                autoPlay
                playsInline
                ref={(element) => {
                  if (element && element.srcObject !== stream) {
                    element.srcObject = stream;
                  }
                }}
                className="h-full min-h-48 w-full object-cover"
              />
            ) : (
              <>
                <audio
                  autoPlay
                  ref={(element) => {
                    if (element && element.srcObject !== stream) {
                      element.srcObject = stream;
                    }
                  }}
                />

                <div className="flex min-h-48 flex-col items-center justify-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-600 text-xl font-bold">
                    {initials(remoteNames[userId] || "Member")}
                  </div>

                  <span className="text-sm">
                    {remoteNames[userId] || "Conexa member"}
                  </span>
                </div>
              </>
            )}

            <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2 py-1 text-xs">
              {remoteNames[userId] || "Conexa member"}
            </span>
          </div>
        ))}

        {Object.keys(remoteStreams).length === 0 && (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">
            Waiting for others to join…
          </div>
        )}
      </div>

      <footer className="flex items-center justify-center gap-3 border-t border-white/10 p-5">
        <button
          type="button"
          onClick={toggleMute}
          className={`rounded-2xl p-4 ${
            muted ? "bg-rose-600" : "bg-white/10 hover:bg-white/20"
          }`}
          title={muted ? "Unmute" : "Mute"}
        >
          {muted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        {call.type === "video" && (
          <button
            type="button"
            onClick={toggleCamera}
            className={`rounded-2xl p-4 ${
              cameraOff ? "bg-rose-600" : "bg-white/10 hover:bg-white/20"
            }`}
            title={cameraOff ? "Turn camera on" : "Turn camera off"}
          >
            {cameraOff ? <VideoOff size={20} /> : <Video size={20} />}
          </button>
        )}

        <button
          type="button"
          onClick={leaveCall}
          className="rounded-2xl bg-rose-600 p-4 hover:bg-rose-500"
          title="Leave call"
        >
          <PhoneOff size={20} />
        </button>
      </footer>
    </div>
  );

  // ==========================================================
  // MAIN UI
  // ==========================================================

  return (
    <div
      ref={rootRef}
      style={rootHeight ? { height: rootHeight } : undefined}
      className="relative h-[100dvh] min-h-[520px] w-full overflow-hidden bg-white text-slate-900"
    >
      {/* Notifications */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            toast.type === "error" ? "bg-rose-600" : "bg-slate-900"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle size={16} />
          ) : (
            <Check size={16} className="text-emerald-300" />
          )}

          {toast.text}
        </div>
      )}

      {/* Incoming call banner */}
      {callInvite && !call && (
        <div className="fixed right-4 top-4 z-[80] w-[min(92vw,360px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-emerald-100 p-3 text-emerald-700">
              {(callInvite.callType || callInvite.type) === "video" ? (
                <Video size={20} />
              ) : (
                <Phone size={20} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-semibold">
                Incoming group{" "}
                {(callInvite.callType || callInvite.type) === "video"
                  ? "video"
                  : "voice"}{" "}
                call
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                {callInvite.fromName || "A group member"} is calling from{" "}
                {groups.find(
                  (group) => group.id === String(callInvite.groupId)
                )?.name || "your group"}
                .
              </p>
            </div>

            <button
              type="button"
              onClick={declineCall}
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Dismiss call"
            >
              <X size={17} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={declineCall}
              className="rounded-full bg-slate-100 px-3 py-2.5 text-sm font-semibold"
            >
              Decline
            </button>

            <button
              type="button"
              onClick={acceptCall}
              className="rounded-full bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Join call
            </button>
          </div>
        </div>
      )}

      <div className="flex h-full w-full">
        {/* ================================================== */}
        {/* GROUP LIST */}
        {/* ================================================== */}

        <aside
          className={`flex w-full shrink-0 flex-col border-r border-slate-200 bg-white md:w-[340px] lg:w-[380px] ${
            activeGroup ? "hidden md:flex" : "flex"
          }`}
        >
          <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-slate-100 px-5">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Groups</h1>

              <p className="mt-0.5 text-xs text-slate-500">
                Chats with your people
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setGroupName("");
                setGroupDescription("");
                setFriendSearch("");
                setSelectedFriendIds([]);
                setShowCreate(true);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700"
              aria-label="Create a group"
              title="Create group"
            >
              <Plus size={21} />
            </button>
          </header>

          <div className="border-b border-slate-100 p-3">
            <label className="flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2.5">
              <Search size={17} className="shrink-0 text-slate-500" />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search groups"
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
              />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredGroups.length === 0 ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center px-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Users size={28} />
                </div>

                <h2 className="mt-4 font-semibold">No groups yet</h2>

                <p className="mt-1 text-sm text-slate-500">
                  Create a group and choose friends to start chatting.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setGroupName("");
                    setGroupDescription("");
                    setFriendSearch("");
                    setSelectedFriendIds([]);
                    setShowCreate(true);
                  }}
                  className="mt-4 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Create group
                </button>
              </div>
            ) : (
              filteredGroups.map((group) => {
                const selected = activeGroup?.id === group.id;

                const memberNames = group.members
                  .map((member) => member.name)
                  .slice(0, 3)
                  .join(", ");

                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => setActiveGroup(group)}
                    className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left transition hover:bg-slate-50 ${
                      selected ? "bg-emerald-50/70" : "bg-white"
                    }`}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                      {initials(group.name)}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold text-slate-900">
                          {group.name}
                        </span>

                        <span className="shrink-0 text-[11px] text-slate-400">
                          {group.members.length} members
                        </span>
                      </span>

                      <span className="mt-1 block truncate text-sm text-slate-500">
                        {memberNames || "Group chat"}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <footer className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span
              className={`h-2 w-2 rounded-full ${
                socketStatus === "connected" ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />

            {socketStatus === "connected"
              ? "Connected"
              : socketStatus === "connecting"
                ? "Connecting to chat…"
                : "Disconnected — reconnecting"}
          </footer>
        </aside>

        {/* ================================================== */}
        {/* ACTIVE GROUP CHAT */}
        {/* ================================================== */}

        <section
          className={`min-w-0 flex-1 flex-col bg-[#efeae2] ${
            activeGroup ? "flex" : "hidden md:flex"
          }`}
        >
          {!activeGroup ? (
            <div className="flex h-full flex-col items-center justify-center bg-[#f7f8fa] px-8 text-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <MessageCircle size={42} strokeWidth={1.5} />
              </div>

              <h2 className="mt-5 text-2xl font-light text-slate-700">
                Your group chats
              </h2>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                Choose a group to open the conversation, or create a new group
                to bring your friends together.
              </p>
            </div>
          ) : (
            <>
              {/* Chat header with one options popup */}
              <header className="relative z-30 flex min-h-[76px] shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveGroup(null)}
                    className="rounded-full p-2 text-slate-500 hover:bg-slate-100 md:hidden"
                    aria-label="Back to groups"
                  >
                    <ArrowLeft size={20} />
                  </button>

                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                    {initials(activeGroup.name)}
                  </span>

                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-slate-900">
                      {activeGroup.name}
                    </h2>

                    <p className="truncate text-xs text-slate-500">
                      {activeGroup.members.map((member) => member.name).join(", ")}
                    </p>
                  </div>
                </div>

                <div ref={menuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowHeaderMenu((value) => !value)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                    aria-label="Group options"
                    title="Group options"
                  >
                    <MoreVertical size={20} />
                  </button>

                  {showHeaderMenu && (
                    <div
                      role="menu"
                      style={{
                        position: "absolute",
                        right: 0,
                        top: "48px",
                        zIndex: 50,
                        width: "224px",
                        boxSizing: "border-box",
                        padding: "8px 0",
                        borderRadius: "16px",
                        border: "1px solid rgba(255, 255, 255, 0.14)",
                        background:
                          "linear-gradient(160deg, #3b1d4a 0%, #6d2456 55%, #8f2f5c 100%)",
                        boxShadow: "0 20px 45px rgba(30, 10, 40, 0.45)",
                        overflow: "hidden",
                      }}
                    >
                      <MenuItem
                        icon={Phone}
                        label="Voice call"
                        disabled={Boolean(call)}
                        onClick={() => {
                          setShowHeaderMenu(false);
                          startCall("voice");
                        }}
                      />

                      <MenuItem
                        icon={Video}
                        label="Video call"
                        disabled={Boolean(call)}
                        onClick={() => {
                          setShowHeaderMenu(false);
                          startCall("video");
                        }}
                      />

                      <MenuItem
                        icon={UserPlus}
                        label="Add friends"
                        disabled={activeGroup.members.length >= activeGroup.maxMembers}
                        onClick={() => {
                          setShowHeaderMenu(false);
                          setSelectedFriendIds([]);
                          setFriendSearch("");
                          setShowAddMembers(true);
                        }}
                      />

                      {isOwner && (
                        <>
                          <div
                            style={{
                              margin: "6px 0",
                              borderTop: "1px solid rgba(255, 255, 255, 0.12)",
                            }}
                          />

                          <MenuItem
                            icon={Trash2}
                            label="Delete group"
                            danger
                            disabled={deleting}
                            onClick={() => {
                              setShowHeaderMenu(false);
                              setShowDeleteConfirm(true);
                            }}
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              </header>

              <div className="flex shrink-0 items-center justify-center gap-2 px-3 py-2 text-[11px] text-slate-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    socketStatus === "connected" ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />

                {socketStatus === "connected"
                  ? "Messages update in real time"
                  : "Waiting for connection…"}
              </div>

              <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  ref={messagesScrollRef}
                  className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3 sm:px-6 sm:py-5"
                >
                  {messages.length === 0 ? (
                    <div className="mx-auto mt-8 max-w-sm rounded-xl bg-white/90 px-5 py-4 text-center shadow-sm">
                      <p className="text-sm font-medium text-slate-700">
                        No messages yet
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Say hello to start the conversation.
                      </p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const isMine = message.senderId === myId;

                      return (
                        <div
                          key={message.id}
                          className={`group flex ${
                            isMine ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-2.5 py-2 shadow-sm sm:max-w-[70%] ${
                              isMine
                                ? "rounded-tr-sm bg-[#d9fdd3] text-slate-900"
                                : "rounded-tl-sm bg-white text-slate-800"
                            }`}
                          >
                            {!isMine && (
                              <p className="mb-1 px-1 text-xs font-semibold text-emerald-700">
                                {message.sender}
                              </p>
                            )}

                            {renderMessageBody(message)}

                            <div className="mt-1 flex items-center justify-end gap-2 px-1">
                              {isMine && !message.deleted && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(message)}
                                  className="text-[10px] text-slate-500 opacity-0 transition hover:text-rose-600 group-hover:opacity-100"
                                >
                                  Delete
                                </button>
                              )}

                              <span className="text-[10px] text-slate-500">
                                {message.time}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={handleComposerSubmit}
                  className="relative z-30 shrink-0 border-t border-slate-200 bg-white px-3 py-3 sm:px-5"
                >
                  {/* Pending photos and videos */}
                  {pendingMedia.length > 0 && (
                    <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
                      {pendingMedia.map((media) => (
                        <div
                          key={media.id}
                          className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100"
                        >
                          {media.kind === "video" ? (
                            <video
                              src={media.previewUrl}
                              muted
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={media.previewUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => removePendingMedia(media.id)}
                            disabled={mediaBusy}
                            className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white disabled:opacity-40"
                            aria-label="Remove"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}

                      {mediaUpload && (
                        <div className="flex h-20 min-w-[130px] flex-col justify-center rounded-xl bg-emerald-50 px-3 text-xs text-emerald-800">
                          <span className="font-semibold">
                            Sending {mediaUpload.index}/{mediaUpload.total}
                          </span>

                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-200">
                            <div
                              className="h-full bg-emerald-600 transition-all"
                              style={{ width: `${mediaUpload.percent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {recording ? (
                    <div className="flex items-center gap-3 rounded-full bg-rose-50 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => stopRecording(true)}
                        className="rounded-full p-2 text-rose-600 hover:bg-rose-100"
                        aria-label="Cancel voice message"
                        title="Cancel"
                      >
                        <Trash2 size={18} />
                      </button>

                      <span className="flex flex-1 items-center gap-2 text-sm font-medium text-rose-700">
                        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-600" />
                        Recording {formatDuration(recordSeconds)}
                      </span>

                      <button
                        type="button"
                        onClick={() => stopRecording(false)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                        aria-label="Send voice message"
                        title="Send"
                      >
                        <Send size={18} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {/* Attach menu */}
                      <div ref={attachRef} className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowAttachMenu((value) => !value)}
                          disabled={mediaBusy}
                          className={`flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 ${
                            showAttachMenu ? "bg-slate-100" : ""
                          }`}
                          aria-label="Attach"
                          title="Attach"
                        >
                          <Plus
                            size={22}
                            className={`transition ${showAttachMenu ? "rotate-45" : ""}`}
                          />
                        </button>

                        {showAttachMenu && (
                          <div className="absolute bottom-14 left-0 z-40 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachMenu(false);
                                fileInputRef.current?.click();
                              }}
                              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-slate-50"
                            >
                              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                                <ImageIcon size={18} />
                              </span>

                              <span>
                                <span className="block text-sm font-semibold text-slate-800">
                                  Photos & videos
                                </span>

                                <span className="block text-xs text-slate-500">
                                  Images, GIF files or videos
                                </span>
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachMenu(false);
                                setShowGif(true);
                              }}
                              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-slate-50"
                            >
                              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-emerald-700">
                                GIF
                              </span>

                              <span>
                                <span className="block text-sm font-semibold text-slate-800">
                                  GIF
                                </span>

                                <span className="block text-xs text-slate-500">
                                  Search or paste a GIF link
                                </span>
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      <input
                        value={messageText}
                        onChange={(event) => setMessageText(event.target.value)}
                        placeholder={
                          pendingMedia.length ? "Add a caption…" : "Type a message"
                        }
                        maxLength={4000}
                        className="min-w-0 flex-1 rounded-full bg-slate-100 px-4 py-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-emerald-200"
                      />

                      {showSend ? (
                        <button
                          type="submit"
                          disabled={sending || mediaBusy || socketStatus !== "connected"}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                          aria-label="Send message"
                          title="Send"
                        >
                          {sending || mediaBusy ? (
                            <LoaderCircle size={18} className="animate-spin" />
                          ) : (
                            <Send size={18} />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={startRecording}
                          disabled={mediaBusy || socketStatus !== "connected"}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                          aria-label="Record voice message"
                          title="Voice message"
                        >
                          <Mic size={18} />
                        </button>
                      )}
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleFilesPicked}
                    className="hidden"
                  />
                </form>
              </main>
            </>
          )}
        </section>
      </div>

      {/* ====================================================== */}
      {/* CREATE GROUP MODAL */}
      {/* ====================================================== */}

      {showCreate && (
        <Modal
          title="New group"
          subtitle="Give your group a name and choose friends to add."
          onClose={() => setShowCreate(false)}
        >
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Group name
              </label>

              <input
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="Enter group name"
                required
                maxLength={80}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Description (optional)
              </label>

              <textarea
                value={groupDescription}
                onChange={(event) => setGroupDescription(event.target.value)}
                placeholder="What is this group about?"
                maxLength={500}
                rows={2}
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Add friends (optional)
              </label>

              <label className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                <Search size={16} className="text-slate-400" />

                <input
                  value={friendSearch}
                  onChange={(event) => setFriendSearch(event.target.value)}
                  placeholder="Search friends"
                  className="w-full text-sm outline-none"
                />
              </label>

              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 p-1">
                {createFriendChoices.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">
                    No friends found. Add friends in Contacts first.
                  </p>
                ) : (
                  createFriendChoices.map((friend) => (
                    <label
                      key={friend.userId}
                      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedFriendIds.includes(friend.userId)}
                        onChange={(event) => {
                          setSelectedFriendIds((previous) =>
                            event.target.checked
                              ? [...previous, friend.userId]
                              : previous.filter((id) => id !== friend.userId)
                          );
                        }}
                        className="h-4 w-4 accent-emerald-600"
                      />

                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                        {initials(friend.name)}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {friend.name}
                        </span>

                        <span className="block truncate text-xs text-slate-500">
                          {friend.username ? `@${friend.username}` : friend.email}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>

              <p className="mt-1.5 text-xs text-slate-500">
                {selectedFriendIds.length} friend(s) selected
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !groupName.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {loading && <LoaderCircle size={16} className="animate-spin" />}

              Create group
            </button>
          </form>
        </Modal>
      )}

      {/* ====================================================== */}
      {/* ADD MEMBERS MODAL */}
      {/* ====================================================== */}

      {showAddMembers && activeGroup && (
        <Modal
          title="Add friends"
          subtitle="Choose friends to add to this group."
          onClose={() => setShowAddMembers(false)}
        >
          <form onSubmit={handleAddMembers} className="space-y-4">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
              <Search size={16} className="text-slate-400" />

              <input
                value={friendSearch}
                onChange={(event) => setFriendSearch(event.target.value)}
                placeholder="Search friends"
                className="w-full text-sm outline-none"
              />
            </label>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 p-1">
              {availableFriends.length === 0 ? (
                <p className="p-3 text-sm text-slate-500">
                  No friends available to add.
                </p>
              ) : (
                availableFriends.map((friend) => (
                  <label
                    key={friend.userId}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedFriendIds.includes(friend.userId)}
                      onChange={(event) => {
                        setSelectedFriendIds((previous) =>
                          event.target.checked
                            ? [...previous, friend.userId]
                            : previous.filter((id) => id !== friend.userId)
                        );
                      }}
                      className="h-4 w-4 accent-emerald-600"
                    />

                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                      {initials(friend.name)}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {friend.name}
                      </span>

                      <span className="block truncate text-xs text-slate-500">
                        {friend.username ? `@${friend.username}` : friend.email}
                      </span>
                    </span>
                  </label>
                ))
              )}
            </div>

            <button
              type="submit"
              disabled={loading || selectedFriendIds.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {loading && <LoaderCircle size={16} className="animate-spin" />}

              Add to group
            </button>
          </form>
        </Modal>
      )}

      {/* ====================================================== */}
      {/* GIF MODAL */}
      {/* ====================================================== */}

      {showGif && activeGroup && (
        <Modal
          title="Send a GIF"
          subtitle={
            GIPHY_API_KEY
              ? "Search GIPHY or paste a GIF link."
              : "Paste a GIF link below. Add VITE_GIPHY_API_KEY to .env to enable search."
          }
          onClose={() => setShowGif(false)}
        >
          {GIPHY_API_KEY && (
            <>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                <Search size={16} className="text-slate-400" />

                <input
                  value={gifQuery}
                  onChange={(event) => setGifQuery(event.target.value)}
                  placeholder="Search GIFs"
                  className="w-full text-sm outline-none"
                />
              </label>

              <div className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto">
                {gifLoading && (
                  <div className="col-span-3 flex justify-center py-6">
                    <LoaderCircle size={22} className="animate-spin text-emerald-600" />
                  </div>
                )}

                {!gifLoading && gifResults.length === 0 && (
                  <p className="col-span-3 py-6 text-center text-sm text-slate-500">
                    No GIFs found.
                  </p>
                )}

                {!gifLoading &&
                  gifResults.map((gif) => (
                    <button
                      key={gif.id}
                      type="button"
                      onClick={() => sendGif(gif.url, gif.title)}
                      disabled={sending}
                      className="overflow-hidden rounded-xl bg-slate-100 transition hover:opacity-90 disabled:opacity-50"
                    >
                      <img
                        src={gif.preview}
                        alt={gif.title}
                        loading="lazy"
                        className="h-24 w-full object-cover"
                      />
                    </button>
                  ))}
              </div>
            </>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              sendGif(gifUrlInput.trim(), "GIF");
            }}
            className="flex gap-2"
          >
            <input
              value={gifUrlInput}
              onChange={(event) => setGifUrlInput(event.target.value)}
              placeholder="https://… GIF link"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />

            <button
              type="submit"
              disabled={!gifUrlInput.trim() || sending}
              className="rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              Send
            </button>
          </form>
        </Modal>
      )}

      {/* ====================================================== */}
      {/* DELETE GROUP CONFIRM MODAL */}
      {/* ====================================================== */}

      {showDeleteConfirm && activeGroup && (
        <Modal
          title="Delete group?"
          subtitle={`"${activeGroup.name}" and all its messages will be permanently deleted for every member. This cannot be undone.`}
          onClose={() => {
            if (!deleting) setShowDeleteConfirm(false);
          }}
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              disabled={deleting}
              className="flex-1 rounded-full bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDeleteGroup}
              disabled={deleting}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-slate-300"
            >
              {deleting && <LoaderCircle size={16} className="animate-spin" />}

              Delete group
            </button>
          </div>
        </Modal>
      )}

      {callView}
    </div>
  );
}