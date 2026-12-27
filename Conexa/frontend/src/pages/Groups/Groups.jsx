import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  LoaderCircle,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Users,
  UserPlus,
  Video,
  VideoOff,
  X,
} from "lucide-react";

import {
  api,
  getToken,
  getUser,
} from "../../lib/Api.js";

import {
  createGroupSocket,
} from "../../lib/groupSocket.js";

import AuthForm from "../Auth/AuthForm.jsx";

// ============================================================
// CONFIGURATION
// ============================================================

const MAX_MEMBERS = 256;

const RTC_CONFIGURATION = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

// ============================================================
// HELPERS
// ============================================================

function getId(value) {
  if (!value) return "";

  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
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
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return "U";

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function extractArray(value, keys = []) {
  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) {
      return value[key];
    }

    if (Array.isArray(value?.data?.[key])) {
      return value.data[key];
    }
  }

  if (Array.isArray(value?.data)) {
    return value.data;
  }

  if (Array.isArray(value?.results)) {
    return value.results;
  }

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
    person.name ||
    person.fullName ||
    person.username ||
    raw.name ||
    "Conexa member";

  const role = String(raw.role || "member").toLowerCase();

  return {
    userId,
    name,
    username: person.username || "",
    email: person.email || "",
    avatar: person.avatar || person.profileImage || "",
    role: ["owner", "admin"].includes(role)
      ? "Admin"
      : "Member",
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
    person.name ||
    person.fullName ||
    person.username ||
    raw.name ||
    "Conexa friend";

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

  const members = (
    Array.isArray(raw.members) ? raw.members : []
  )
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
    raw.sender && typeof raw.sender === "object"
      ? raw.sender
      : null;

  const senderId =
    getId(raw.senderId) ||
    getId(sender) ||
    (typeof raw.sender === "string" ? raw.sender : "");

  const senderName =
    sender?.name ||
    sender?.fullName ||
    sender?.username ||
    raw.senderName ||
    raw.name ||
    "Conexa member";

  const rawDate = new Date(
    raw.createdAt || raw.updatedAt || raw.time || Date.now()
  );

  const safeDate = Number.isNaN(rawDate.getTime())
    ? new Date()
    : rawDate;

  const id =
    getId(raw) ||
    `${senderId}-${safeDate.getTime()}`;

  return {
    id,
    senderId,
    sender: senderName,
    avatar: sender?.avatar || initials(senderName),
    text: String(raw.content ?? raw.text ?? ""),
    createdAt: safeDate.toISOString(),
    time: safeDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    type: raw.type || "text",
    deleted: Boolean(raw.deleted),
  };
}

// Socket actions that use acknowledgements must finish or time out.
function emitWithAck(
  socket,
  eventName,
  payload,
  timeoutMs = 12000
) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(
        new Error(
          "The realtime connection is not connected. Check the backend."
        )
      );
      return;
    }

    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;

      settled = true;

      reject(
        new Error(
          "The server did not respond. Please try again."
        )
      );
    }, timeoutMs);

    socket.emit(eventName, payload, (response) => {
      if (settled) return;

      settled = true;
      window.clearTimeout(timer);

      if (!response?.success) {
        reject(
          new Error(
            response?.message || "The action failed."
          )
        );
        return;
      }

      resolve(response);
    });
  });
}

// ============================================================
// MODAL
// ============================================================

function Modal({
  title,
  subtitle,
  onClose,
  children,
}) {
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
            <h2 className="text-lg font-bold text-slate-900">
              {title}
            </h2>

            {subtitle && (
              <p className="mt-1 text-sm text-slate-500">
                {subtitle}
              </p>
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

// ============================================================
// GROUPS COMPONENT
// ============================================================

export default function Groups() {
  const [me, setMe] = useState(() => getUser());

  const myId = getId(me);
  const myName =
    me?.name ||
    me?.fullName ||
    me?.username ||
    "Me";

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

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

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

  // Keep refs synchronized with React state.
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
  // Load groups
  // ----------------------------------------------------------

  const loadGroups = useCallback(async () => {
    try {
      const response = await api("/groups");

      const list = extractArray(response, [
        "groups",
        "results",
      ])
        .map(normalizeGroup)
        .filter((group) => group.id);

      setGroups(list);

      setActiveGroup((current) => {
        if (!current) return null;

        return (
          list.find((group) => group.id === current.id) ||
          null
        );
      });

      return list;
    } catch (error) {
      showToast(
        error.message || "Could not load groups.",
        "error"
      );

      return [];
    }
  }, [showToast]);

  // ----------------------------------------------------------
  // Load accepted friends
  // ----------------------------------------------------------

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
        .filter(
          (friend) =>
            friend.userId &&
            friend.userId !== myId
        );

      setFriends(list);
    } catch (error) {
      console.error(
        "Could not load Conexa friends:",
        error
      );

      setFriends([]);

      showToast(
        error.message || "Could not load your friends.",
        "error"
      );
    }
  }, [myId, showToast]);

  useEffect(() => {
    if (!myId || !getToken()) return;

    loadGroups();
    loadFriends();
  }, [myId, loadGroups, loadFriends]);

  // ----------------------------------------------------------
  // WebRTC cleanup helpers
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

  // ----------------------------------------------------------
  // Socket signaling helpers
  // ----------------------------------------------------------

  const sendSignal = useCallback(
    (groupId, callId, toUserId, signal) => {
      const socket = socketRef.current;

      if (!socket?.connected) return;

      socket.emit("group:call:signal", {
        groupId,
        callId,
        toUserId,
        signal,
      });
    },
    []
  );

  const ensurePeerConnection = useCallback(
    (peerId, callInfo) => {
      const remoteId = String(peerId);

      const existing =
        peerConnectionsRef.current.get(remoteId);

      if (existing) return existing;

      const connection = new RTCPeerConnection(
        RTC_CONFIGURATION
      );

      const stream = localStreamRef.current;

      if (stream) {
        stream.getTracks().forEach((track) => {
          connection.addTrack(track, stream);
        });
      }

      connection.onicecandidate = (event) => {
        if (!event.candidate) return;

        sendSignal(
          callInfo.groupId,
          callInfo.callId,
          remoteId,
          { candidate: event.candidate }
        );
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

      peerConnectionsRef.current.set(
        remoteId,
        connection
      );

      return connection;
    },
    [sendSignal]
  );

  const makeOffer = useCallback(
    async (peerId, callInfo) => {
      try {
        const connection = ensurePeerConnection(
          peerId,
          callInfo
        );

        if (connection.signalingState !== "stable") {
          return;
        }

        const offer = await connection.createOffer();

        await connection.setLocalDescription(offer);

        sendSignal(
          callInfo.groupId,
          callInfo.callId,
          String(peerId),
          { description: connection.localDescription }
        );
      } catch (error) {
        console.error(
          "Could not create WebRTC offer:",
          error
        );

        setCallError(
          "Could not connect to a call participant."
        );
      }
    },
    [ensurePeerConnection, sendSignal]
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

      const fromUserId = String(
        payload?.fromUserId || ""
      );

      if (!fromUserId || fromUserId === myId) {
        return;
      }

      try {
        const connection = ensurePeerConnection(
          fromUserId,
          current
        );

        const signal = payload.signal || {};

        if (signal.description) {
          await connection.setRemoteDescription(
            new RTCSessionDescription(
              signal.description
            )
          );

          // Apply ICE candidates that arrived before the description.
          const pending =
            pendingCandidatesRef.current.get(fromUserId) || [];

          for (const candidate of pending) {
            try {
              await connection.addIceCandidate(
                new RTCIceCandidate(candidate)
              );
            } catch (error) {
              console.warn(
                "Could not apply queued ICE candidate:",
                error.message
              );
            }
          }

          pendingCandidatesRef.current.delete(fromUserId);

          if (signal.description.type === "offer") {
            const answer = await connection.createAnswer();

            await connection.setLocalDescription(answer);

            sendSignal(
              current.groupId,
              current.callId,
              fromUserId,
              { description: connection.localDescription }
            );
          }
        }

        if (signal.candidate) {
          if (!connection.remoteDescription) {
            const pending =
              pendingCandidatesRef.current.get(fromUserId) || [];

            pending.push(signal.candidate);

            pendingCandidatesRef.current.set(
              fromUserId,
              pending
            );
          } else {
            await connection.addIceCandidate(
              new RTCIceCandidate(signal.candidate)
            );
          }
        }
      } catch (error) {
        console.error("WebRTC signaling error:", error);

        setCallError(
          "A call connection failed. Check your network and permissions."
        );
      }
    },
    [ensurePeerConnection, myId, sendSignal]
  );

  const handleParticipantJoined = useCallback(
    async (payload) => {
      const current = callRef.current;

      const participant = payload?.participant;
      const participantId = String(
        participant?.userId || ""
      );

      if (
        !current ||
        !participantId ||
        participantId === myId
      ) {
        return;
      }

      if (
        String(payload.groupId) !== current.groupId ||
        String(payload.callId) !== current.callId
      ) {
        return;
      }

      setRemoteNames((previous) => ({
        ...previous,
        [participantId]:
          participant.name || "Conexa member",
      }));

      // Existing call participants create an offer to the new participant.
      await makeOffer(participantId, current);
    },
    [makeOffer, myId]
  );

  useEffect(() => {
    handleCallSignalRef.current = handleCallSignal;
  }, [handleCallSignal]);

  useEffect(() => {
    handleParticipantJoinedRef.current =
      handleParticipantJoined;
  }, [handleParticipantJoined]);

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

    const onConnect = () => {
      setSocketStatus("connected");
    };

    const onDisconnect = () => {
      setSocketStatus("disconnected");
    };

    const onConnectError = (error) => {
      console.error(
        "Conexa group socket error:",
        error.message
      );

      setSocketStatus("disconnected");
    };

    const onNewMessage = ({ message } = {}) => {
      if (!message) return;

      const messageGroupId =
        getId(message.group) ||
        getId(message.groupId);

      if (
        messageGroupId !==
        String(activeGroupRef.current?.id || "")
      ) {
        return;
      }

      const normalized = normalizeMessage(message);

      setMessages((previous) => {
        if (
          previous.some(
            (item) => item.id === normalized.id
          )
        ) {
          return previous;
        }

        return [...previous, normalized];
      });
    };

    const onMessageDeleted = ({
      groupId,
      messageId,
    } = {}) => {
      if (
        String(groupId) !==
        String(activeGroupRef.current?.id || "")
      ) {
        return;
      }

      setMessages((previous) =>
        previous.map((message) =>
          message.id === String(messageId)
            ? {
                ...message,
                text: "This message was deleted",
                deleted: true,
              }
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

    const onParticipantLeft = ({
      groupId,
      callId,
      userId,
    } = {}) => {
      const current = callRef.current;
      const peerId = String(userId || "");

      if (
        !current ||
        current.groupId !== String(groupId) ||
        current.callId !== String(callId)
      ) {
        return;
      }

      const connection =
        peerConnectionsRef.current.get(peerId);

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

    const onCallEnded = ({
      groupId,
      callId,
      message,
    } = {}) => {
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

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    socket.on("group:new-message", onNewMessage);
    socket.on("group:message:deleted", onMessageDeleted);

    socket.on("group:call:incoming", onIncomingCall);

    socket.on(
      "group:call:participant-joined",
      (payload) =>
        handleParticipantJoinedRef.current?.(payload)
    );

    socket.on(
      "group:call:signal",
      (payload) =>
        handleCallSignalRef.current?.(payload)
    );

    socket.on(
      "group:call:participant-left",
      onParticipantLeft
    );

    socket.on("group:call:ended", onCallEnded);

    /*
     * Delay the initial connection by one task. React Strict Mode runs
     * an extra setup/cleanup cycle in development, and this allows the
     * first cleanup to cancel its pending connection.
     *
     * groupSocket.js should use autoConnect: false.
     */
    const connectTimer = window.setTimeout(() => {
      if (
        socketRef.current === socket &&
        !socket.connected
      ) {
        socket.connect();
      }
    }, 0);

    return () => {
      window.clearTimeout(connectTimer);

      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);

      socket.off("group:new-message", onNewMessage);
      socket.off(
        "group:message:deleted",
        onMessageDeleted
      );

      socket.off(
        "group:call:incoming",
        onIncomingCall
      );

      socket.off(
        "group:call:participant-joined"
      );

      socket.off("group:call:signal");

      socket.off(
        "group:call:participant-left",
        onParticipantLeft
      );

      socket.off("group:call:ended", onCallEnded);

      // This component owns its socket instance.
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [
    myId,
    closePeerConnections,
    stopLocalMedia,
    showToast,
  ]);

  // ----------------------------------------------------------
  // Join group and load chat history
  // ----------------------------------------------------------

  useEffect(() => {
    const socket = socketRef.current;
    const groupId = activeGroup?.id;

    if (!groupId) {
      setMessages([]);
      return undefined;
    }

    if (
      !socket ||
      !socket.connected ||
      socketStatus !== "connected"
    ) {
      return undefined;
    }

    let cancelled = false;

    const joinGroup = async () => {
      try {
        await emitWithAck(socket, "group:join", {
          groupId,
        });

        const history = await emitWithAck(
          socket,
          "group:history:load",
          {
            groupId,
            limit: 100,
          }
        );

        if (cancelled) return;

        const loadedMessages = extractArray(history, [
          "messages",
          "results",
        ]).map(normalizeMessage);

        // Preserve any live messages received while history was loading.
        setMessages((previous) => {
          const merged = new Map();

          loadedMessages.forEach((message) => {
            merged.set(message.id, message);
          });

          previous.forEach((message) => {
            merged.set(message.id, message);
          });

          return [...merged.values()].sort(
            (a, b) =>
              new Date(a.createdAt) -
              new Date(b.createdAt)
          );
        });
      } catch (error) {
        if (!cancelled) {
          showToast(
            error.message || "Could not open group chat.",
            "error"
          );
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
  }, [
    activeGroup?.id,
    socketStatus,
    showToast,
  ]);

  // ----------------------------------------------------------
  // Unmount cleanup
  // ----------------------------------------------------------

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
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
      new Set(
        (activeGroup?.members || []).map(
          (member) => member.userId
        )
      ),
    [activeGroup]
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
        `${friend.name} ${friend.username} ${friend.email}`
          .toLowerCase();

      return searchable.includes(query);
    });
  }, [friends, friendSearch]);

  const availableFriends = useMemo(() => {
    const query = friendSearch.toLowerCase().trim();

    return friends.filter((friend) => {
      if (currentMemberIds.has(friend.userId)) {
        return false;
      }

      const searchable =
        `${friend.name} ${friend.username} ${friend.email}`
          .toLowerCase();

      return searchable.includes(query);
    });
  }, [friends, currentMemberIds, friendSearch]);

  // ----------------------------------------------------------
  // Create a group
  // ----------------------------------------------------------

  const handleCreateGroup = async (event) => {
    event.preventDefault();

    if (!groupName.trim() || loading) return;

    if (selectedFriendIds.length + 1 > MAX_MEMBERS) {
      showToast(
        `A group can contain at most ${MAX_MEMBERS} members.`,
        "error"
      );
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

      let created =
        response?.group ||
        response?.data?.group ||
        response?.data ||
        response;

      let createdId = getId(created);

      if (!createdId) {
        const refreshed = await loadGroups();

        createdId =
          refreshed.find(
            (group) => group.name === groupName.trim()
          )?.id || "";
      }

      if (!createdId) {
        throw new Error(
          "The group was created, but the server did not return its ID."
        );
      }

      if (selectedFriendIds.length) {
        await api(
          `/group-feature/${createdId}/members`,
          {
            method: "POST",
            body: {
              userIds: selectedFriendIds,
            },
          }
        );
      }

      const refreshedGroups = await loadGroups();

      const newGroup =
        refreshedGroups.find(
          (group) => group.id === createdId
        ) ||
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
      showToast(
        error.message || "Could not create the group.",
        "error"
      );

      await loadGroups();
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------------
  // Add members to a group
  // ----------------------------------------------------------

  const handleAddMembers = async (event) => {
    event.preventDefault();

    if (
      !activeGroup ||
      !selectedFriendIds.length ||
      loading
    ) {
      return;
    }

    if (
      activeGroup.members.length +
        selectedFriendIds.length >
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
      await api(
        `/group-feature/${activeGroup.id}/members`,
        {
          method: "POST",
          body: {
            userIds: selectedFriendIds,
          },
        }
      );

      const refreshed = await loadGroups();

      const updatedGroup =
        refreshed.find(
          (group) => group.id === activeGroup.id
        ) || activeGroup;

      setActiveGroup(updatedGroup);

      await loadFriends();

      setSelectedFriendIds([]);
      setFriendSearch("");
      setShowAddMembers(false);

      showToast("Friends added to the group.");
    } catch (error) {
      showToast(
        error.message || "Could not add those friends.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------------
  // Send a chat message
  // ----------------------------------------------------------

  const handleSendMessage = async (event) => {
    event.preventDefault();

    const content = messageText.trim();
    const socket = socketRef.current;

    if (
      !content ||
      !activeGroup ||
      sending
    ) {
      return;
    }

    if (!socket?.connected) {
      showToast(
        "The chat is disconnected. Reconnecting…",
        "error"
      );
      return;
    }

    setSending(true);

    try {
      await emitWithAck(socket, "group:message", {
        groupId: activeGroup.id,
        type: "text",
        content,
      });

      setMessageText("");
    } catch (error) {
      showToast(
        error.message || "Message could not be sent.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  // ----------------------------------------------------------
  // Delete a message
  // ----------------------------------------------------------

  const handleDeleteMessage = async (message) => {
    if (!activeGroup || !message) return;

    try {
      await emitWithAck(
        socketRef.current,
        "group:message:delete",
        {
          groupId: activeGroup.id,
          messageId: message.id,
        }
      );
    } catch (error) {
      showToast(
        error.message || "Could not delete the message.",
        "error"
      );
    }
  };

  // ----------------------------------------------------------
  // Start a voice or video call
  // ----------------------------------------------------------

  const startCall = async (type) => {
    if (!activeGroup || callRef.current) return;

    setCallError("");

    if (!socketRef.current?.connected) {
      setCallError(
        "The realtime connection is unavailable. Reconnect and try again."
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCallError(
        "Camera and microphone require localhost or HTTPS."
      );
      return;
    }

    let stream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });

      localStreamRef.current = stream;
      setLocalStream(stream);

      const response = await emitWithAck(
        socketRef.current,
        "group:call:start",
        {
          groupId: activeGroup.id,
          type,
        }
      );

      const callInfo = {
        groupId: String(activeGroup.id),
        callId: String(response.callId),
        type,
        hostId: myId,
        groupName: activeGroup.name,
      };

      callRef.current = callInfo;
      setCall(callInfo);

      setMuted(false);
      setCameraOff(false);

      showToast(
        `${type === "video" ? "Video" : "Voice"} call started.`
      );
    } catch (error) {
      stream?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
      setLocalStream(null);

      setCallError(
        error.message || "Could not start the call."
      );
    }
  };

  // ----------------------------------------------------------
  // Decline an incoming call
  // ----------------------------------------------------------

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

  // ----------------------------------------------------------
  // Accept an incoming call
  // ----------------------------------------------------------

  const acceptCall = async () => {
    const invite = callInvite;

    if (!invite || callRef.current) return;

    const groupId = String(invite.groupId);

    const group = groups.find(
      (item) => item.id === groupId
    );

    if (!group) {
      showToast(
        "This group is not available in your account.",
        "error"
      );

      setCallInvite(null);
      return;
    }

    setCallError("");

    let stream;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera and microphone require localhost or HTTPS."
        );
      }

      const type = invite.callType || invite.type || "voice";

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

      callRef.current = callInfo;
      setCall(callInfo);
      setActiveGroup(group);

      const response = await emitWithAck(
        socketRef.current,
        "group:call:join",
        {
          groupId,
          callId: callInfo.callId,
        }
      );

      for (const participant of response.participants || []) {
        if (!participant?.userId) continue;

        setRemoteNames((previous) => ({
          ...previous,
          [String(participant.userId)]:
            participant.name || "Conexa member",
        }));
      }

      setCallInvite(null);
      setMuted(false);
      setCameraOff(false);
    } catch (error) {
      stream?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
      setLocalStream(null);

      callRef.current = null;
      setCall(null);

      setCallError(
        error.message || "Could not join the call."
      );
    }
  };

  // ----------------------------------------------------------
  // Leave a call
  // ----------------------------------------------------------

  const leaveCall = async () => {
    const current = callRef.current;

    if (!current) return;

    const socket = socketRef.current;

    if (socket?.connected) {
      const isHost =
        String(current.hostId) === myId;

      try {
        await emitWithAck(
          socket,
          isHost
            ? "group:call:end"
            : "group:call:leave",
          {
            groupId: current.groupId,
            callId: current.callId,
          }
        );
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

  // ----------------------------------------------------------
  // Microphone and camera controls
  // ----------------------------------------------------------

  const toggleMute = () => {
    const nextMuted = !muted;

    localStreamRef.current
      ?.getAudioTracks()
      .forEach((track) => {
        track.enabled = !nextMuted;
      });

    setMuted(nextMuted);
  };

  const toggleCamera = () => {
    const nextCameraOff = !cameraOff;

    localStreamRef.current
      ?.getVideoTracks()
      .forEach((track) => {
        track.enabled = !nextCameraOff;
      });

    setCameraOff(nextCameraOff);
  };

  // ----------------------------------------------------------
  // Authentication fallback
  // ----------------------------------------------------------

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Users size={28} />
          </div>

          <h1 className="text-center text-xl font-bold text-slate-900">
            Sign in to Conexa Groups
          </h1>

          <p className="text-center text-sm text-slate-500">
            Create groups with your friends, chat in real time,
            and start group calls.
          </p>

          <AuthForm
            defaultMode="login"
            onSuccess={(user) => {
              setMe(user || getUser());
            }}
          />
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
            {call.type === "video" ? (
              <Video size={20} />
            ) : (
              <Phone size={20} />
            )}
          </div>

          <div>
            <h2 className="font-bold">
              {call.groupName || "Group call"}
            </h2>

            <p className="text-xs text-slate-400">
              Live {call.type} call
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={leaveCall}
          className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold hover:bg-rose-500"
        >
          <PhoneOff
            size={16}
            className="mr-2 inline"
          />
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
                  if (
                    element &&
                    element.srcObject !== stream
                  ) {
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
                    if (
                      element &&
                      element.srcObject !== stream
                    ) {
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
      </div>

      <footer className="flex items-center justify-center gap-3 border-t border-white/10 p-5">
        <button
          type="button"
          onClick={toggleMute}
          className={`rounded-2xl p-4 ${
            muted
              ? "bg-rose-600"
              : "bg-white/10 hover:bg-white/20"
          }`}
          title={muted ? "Unmute" : "Mute"}
        >
          {muted ? (
            <MicOff size={20} />
          ) : (
            <Mic size={20} />
          )}
        </button>

        {call.type === "video" && (
          <button
            type="button"
            onClick={toggleCamera}
            className={`rounded-2xl p-4 ${
              cameraOff
                ? "bg-rose-600"
                : "bg-white/10 hover:bg-white/20"
            }`}
            title={
              cameraOff ? "Turn camera on" : "Turn camera off"
            }
          >
            {cameraOff ? (
              <VideoOff size={20} />
            ) : (
              <Video size={20} />
            )}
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
    <div className="h-[100dvh] min-h-[520px] overflow-hidden bg-white text-slate-900">
      {/* Notifications */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            toast.type === "error"
              ? "bg-rose-600"
              : "bg-slate-900"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle size={16} />
          ) : (
            <Check
              size={16}
              className="text-emerald-300"
            />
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
                {callInvite.fromName || "A group member"} is calling
                from{" "}
                {groups.find(
                  (group) =>
                    group.id === String(callInvite.groupId)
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
              <h1 className="text-xl font-bold tracking-tight">
                Groups
              </h1>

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
              <Search
                size={17}
                className="shrink-0 text-slate-500"
              />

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

                <h2 className="mt-4 font-semibold">
                  No groups yet
                </h2>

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
                const selected =
                  activeGroup?.id === group.id;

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
                      selected
                        ? "bg-emerald-50/70"
                        : "bg-white"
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
                socketStatus === "connected"
                  ? "bg-emerald-500"
                  : "bg-amber-400"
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
                <MessageCircle
                  size={42}
                  strokeWidth={1.5}
                />
              </div>

              <h2 className="mt-5 text-2xl font-light text-slate-700">
                Your group chats
              </h2>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                Choose a group to open the conversation, or create
                a new group to bring your friends together.
              </p>
            </div>
          ) : (
            <>
              <header className="z-10 flex min-h-[76px] shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-5">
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
                      {activeGroup.members
                        .map((member) => member.name)
                        .join(", ")}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => startCall("voice")}
                    disabled={Boolean(call)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-emerald-700 disabled:opacity-40"
                    title="Voice call"
                    aria-label="Voice call"
                  >
                    <Phone size={19} />
                  </button>

                  <button
                    type="button"
                    onClick={() => startCall("video")}
                    disabled={Boolean(call)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-emerald-700 disabled:opacity-40"
                    title="Video call"
                    aria-label="Video call"
                  >
                    <Video size={20} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFriendIds([]);
                      setFriendSearch("");
                      setShowAddMembers(true);
                    }}
                    disabled={
                      activeGroup.members.length >=
                      activeGroup.maxMembers
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-emerald-700 disabled:opacity-40"
                    title="Add friends"
                    aria-label="Add friends"
                  >
                    <UserPlus size={19} />
                  </button>
                </div>
              </header>

              <div className="flex items-center justify-center gap-2 px-3 py-2 text-[11px] text-slate-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    socketStatus === "connected"
                      ? "bg-emerald-500"
                      : "bg-amber-400"
                  }`}
                />

                {socketStatus === "connected"
                  ? "Messages update in real time"
                  : "Waiting for connection…"}
              </div>

              <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3 sm:px-6 sm:py-5">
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
                      const isMine =
                        message.senderId === myId;

                      return (
                        <div
                          key={message.id}
                          className={`group flex ${
                            isMine
                              ? "justify-end"
                              : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[75%] ${
                              isMine
                                ? "rounded-tr-sm bg-[#d9fdd3] text-slate-900"
                                : "rounded-tl-sm bg-white text-slate-800"
                            }`}
                          >
                            {!isMine && (
                              <p className="mb-1 text-xs font-semibold text-emerald-700">
                                {message.sender}
                              </p>
                            )}

                            {message.deleted ? (
                              <p className="text-sm italic text-slate-500">
                                This message was deleted
                              </p>
                            ) : (
                              <p className="whitespace-pre-wrap break-words text-sm leading-5">
                                {message.text}
                              </p>
                            )}

                            <div className="mt-1 flex items-center justify-end gap-2">
                              {isMine && !message.deleted && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteMessage(message)
                                  }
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

                <form
                  onSubmit={handleSendMessage}
                  className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-3 py-3 sm:px-5"
                >
                  <input
                    value={messageText}
                    onChange={(event) =>
                      setMessageText(event.target.value)
                    }
                    placeholder="Type a message"
                    maxLength={4000}
                    className="min-w-0 flex-1 rounded-full bg-slate-100 px-4 py-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-emerald-200"
                  />

                  <button
                    type="submit"
                    disabled={
                      !messageText.trim() ||
                      sending ||
                      socketStatus !== "connected"
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    aria-label="Send message"
                    title="Send message"
                  >
                    {sending ? (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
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
          <form
            onSubmit={handleCreateGroup}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Group name
              </label>

              <input
                value={groupName}
                onChange={(event) =>
                  setGroupName(event.target.value)
                }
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
                onChange={(event) =>
                  setGroupDescription(event.target.value)
                }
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
                <Search
                  size={16}
                  className="text-slate-400"
                />

                <input
                  value={friendSearch}
                  onChange={(event) =>
                    setFriendSearch(event.target.value)
                  }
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
                        checked={selectedFriendIds.includes(
                          friend.userId
                        )}
                        onChange={(event) => {
                          setSelectedFriendIds((previous) =>
                            event.target.checked
                              ? [...previous, friend.userId]
                              : previous.filter(
                                  (id) => id !== friend.userId
                                )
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
                          {friend.username
                            ? `@${friend.username}`
                            : friend.email}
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
              {loading && (
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
              )}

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
          <form
            onSubmit={handleAddMembers}
            className="space-y-4"
          >
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
              <Search
                size={16}
                className="text-slate-400"
              />

              <input
                value={friendSearch}
                onChange={(event) =>
                  setFriendSearch(event.target.value)
                }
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
                      checked={selectedFriendIds.includes(
                        friend.userId
                      )}
                      onChange={(event) => {
                        setSelectedFriendIds((previous) =>
                          event.target.checked
                            ? [...previous, friend.userId]
                            : previous.filter(
                                (id) => id !== friend.userId
                              )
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
                        {friend.username
                          ? `@${friend.username}`
                          : friend.email}
                      </span>
                    </span>
                  </label>
                ))
              )}
            </div>

            <button
              type="submit"
              disabled={
                loading ||
                selectedFriendIds.length === 0
              }
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {loading && (
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
              )}

              Add to group
            </button>
          </form>
        </Modal>
      )}

      {callView}
    </div>
  );
}