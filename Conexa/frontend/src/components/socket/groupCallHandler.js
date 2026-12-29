const crypto = require("crypto");
const mongoose = require("mongoose");

const Group = require("../models/Group");
const User = require("../models/User");

// Active calls memory mein rehti hain: callId -> call info.
// Server restart hone par ye khatam ho jaati hain.
const activeCalls = new Map();

const userRoom = (userId) => `user:${userId}`;
const callRoom = (callId) => `call:${callId}`;

// Wahi user field use karo jo tumhara socket auth middleware set karta hai.
const getSocketUserId = (socket) =>
  String(
    socket.user?.userId ||
      socket.user?.id ||
      socket.user?._id ||
      socket.data?.userId ||
      socket.userId ||
      ""
  );

// Group sirf tab return hota hai jab wo active ho aur user banned na ho.
const getMemberGroup = async (groupId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(groupId)) return null;

  const group = await Group.findById(groupId)
    .select("isActive members")
    .lean();

  if (!group || group.isActive === false) return null;

  const isMember = group.members.some(
    (member) => String(member.user) === userId && !member.banned
  );

  return isMember ? group : null;
};

const getDisplayName = async (userId) => {
  const user = await User.findById(userId).select("name username").lean();
  return user?.name || user?.username || "Conexa member";
};

// Har handler hamesha reply karta hai, error aaye tab bhi.
// Reply na aane par client 12 second baad "server did not respond" dikhata hai.
const bindHandler = (socket, eventName, handler) => {
  socket.on(eventName, async (payload, ack) => {
    const reply = typeof ack === "function" ? ack : () => {};

    try {
      await handler(payload || {}, reply);
    } catch (error) {
      console.error(`${eventName} error:`, error);

      reply({
        success: false,
        message: "Server error. Please try again.",
      });
    }
  });
};

const removeParticipant = (io, { groupId, callId, userId }) => {
  const call = activeCalls.get(callId);

  if (!call) return;

  call.participants.delete(userId);

  io.to(callRoom(callId)).emit("group:call:participant-left", {
    groupId,
    callId,
    userId,
  });

  if (call.participants.size === 0) {
    activeCalls.delete(callId);
  }
};

const registerGroupCallHandlers = (io, socket) => {
  const userId = getSocketUserId(socket);

  if (!userId) return;

  // Incoming call aur signal isi personal room par aate hain.
  socket.join(userRoom(userId));

  // --------------------------------------------------------
  // Call shuru karo
  // --------------------------------------------------------

  bindHandler(socket, "group:call:start", async ({ groupId, type }, reply) => {
    const callType = type === "video" ? "video" : "voice";

    const group = await getMemberGroup(groupId, userId);

    if (!group) {
      return reply({
        success: false,
        message: "Group not found or access denied.",
      });
    }

    const alreadyRunning = [...activeCalls.values()].some(
      (call) => call.groupId === String(groupId)
    );

    if (alreadyRunning) {
      return reply({
        success: false,
        message: "A call is already running in this group.",
      });
    }

    const callId = crypto.randomUUID();
    const name = await getDisplayName(userId);

    activeCalls.set(callId, {
      groupId: String(groupId),
      type: callType,
      hostId: userId,
      participants: new Map([[userId, name]]),
    });

    socket.join(callRoom(callId));
    socket.data.callId = callId;

    // Group ke baaki members ko incoming call bhejo.
    group.members
      .filter((member) => !member.banned)
      .map((member) => String(member.user))
      .filter((memberId) => memberId !== userId)
      .forEach((memberId) => {
        io.to(userRoom(memberId)).emit("group:call:incoming", {
          groupId: String(groupId),
          callId,
          callType,
          fromUserId: userId,
          fromName: name,
        });
      });

    reply({ success: true, callId });
  });

  // --------------------------------------------------------
  // Call join karo
  // --------------------------------------------------------

  bindHandler(socket, "group:call:join", async ({ groupId, callId }, reply) => {
    const call = activeCalls.get(callId);

    if (!call || call.groupId !== String(groupId)) {
      return reply({
        success: false,
        message: "This call has already ended.",
      });
    }

    const group = await getMemberGroup(groupId, userId);

    if (!group) {
      return reply({
        success: false,
        message: "Group not found or access denied.",
      });
    }

    const name = await getDisplayName(userId);

    // Pehle se call mein log, joiner ko chhod ke.
    const participants = [...call.participants]
      .filter(([id]) => id !== userId)
      .map(([id, participantName]) => ({
        userId: id,
        name: participantName,
      }));

    call.participants.set(userId, name);

    socket.join(callRoom(callId));
    socket.data.callId = callId;

    // Existing participants is event par offer bhejenge.
    socket.to(callRoom(callId)).emit("group:call:participant-joined", {
      groupId: String(groupId),
      callId,
      participant: { userId, name },
    });

    reply({ success: true, participants });
  });

  // --------------------------------------------------------
  // WebRTC signal (offer, answer, ICE) ko target user tak bhejo
  // --------------------------------------------------------

  bindHandler(
    socket,
    "group:call:signal",
    async ({ groupId, callId, toUserId, signal }) => {
      const call = activeCalls.get(callId);
      const target = String(toUserId || "");

      if (
        !call ||
        !call.participants.has(userId) ||
        !call.participants.has(target)
      ) {
        return;
      }

      io.to(userRoom(target)).emit("group:call:signal", {
        groupId: String(groupId),
        callId,
        fromUserId: userId,
        signal,
      });
    }
  );

  // --------------------------------------------------------
  // Call chhodo
  // --------------------------------------------------------

  bindHandler(socket, "group:call:leave", async ({ groupId, callId }, reply) => {
    socket.leave(callRoom(callId));
    socket.data.callId = null;

    removeParticipant(io, {
      groupId: String(groupId),
      callId,
      userId,
    });

    reply({ success: true });
  });

  // --------------------------------------------------------
  // Call khatam karo (sirf host)
  // --------------------------------------------------------

  bindHandler(socket, "group:call:end", async ({ groupId, callId }, reply) => {
    const call = activeCalls.get(callId);

    if (!call) {
      return reply({ success: true });
    }

    if (call.hostId !== userId) {
      return reply({
        success: false,
        message: "Only the host can end this call.",
      });
    }

    io.to(callRoom(callId)).emit("group:call:ended", {
      groupId: String(groupId),
      callId,
      message: "The host ended the call.",
    });

    io.in(callRoom(callId)).socketsLeave(callRoom(callId));

    activeCalls.delete(callId);
    socket.data.callId = null;

    reply({ success: true });
  });

  // --------------------------------------------------------
  // Socket disconnect hone par user ko call se hatao
  // --------------------------------------------------------

  socket.on("disconnect", () => {
    const callId = socket.data.callId;

    if (!callId) return;

    const call = activeCalls.get(callId);

    if (!call) return;

    if (call.hostId === userId) {
      io.to(callRoom(callId)).emit("group:call:ended", {
        groupId: call.groupId,
        callId,
        message: "The host left the call.",
      });

      io.in(callRoom(callId)).socketsLeave(callRoom(callId));
      activeCalls.delete(callId);
    } else {
      removeParticipant(io, {
        groupId: call.groupId,
        callId,
        userId,
      });
    }
  });
};

module.exports = { registerGroupCallHandlers };