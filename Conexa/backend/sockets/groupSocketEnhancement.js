const crypto = require("crypto");

const activeCalls = new Map();

const MAX_CALL_PARTICIPANTS = 8;

const userRoom = (userId) =>
  `user:${String(userId)}`;

const normalizeId = (value) =>
  String(value?._id || value?.id || value || "");

const safeAck = (callback, response) => {
  if (typeof callback === "function") {
    callback(response);
  }
};

const participantFromSocket = (socket, userId) => ({
  userId: String(userId),
  name:
    socket.user?.name ||
    socket.user?.username ||
    "Conexa member",
  username: socket.user?.username || "",
  avatar: socket.user?.avatar || "",
  sockets: new Set([socket.id]),
});

const publicParticipant = (participant) => ({
  userId: participant.userId,
  name: participant.name,
  username: participant.username,
  avatar: participant.avatar,
});

module.exports = function registerGroupSocketEnhancements({
  io,
  socket,
  userId,
  Group,
  GroupMessage,
  findGroupMember,
  groupRoom,
}) {
  const currentUserId = String(userId);

  // Personal room for incoming calls and call signaling.
  socket.join(userRoom(currentUserId));

  // ----------------------------------------------------------
  // LOAD SAVED GROUP MESSAGES
  // ----------------------------------------------------------

  socket.on(
    "group:history:load",
    async (
      { groupId, limit = 100 } = {},
      callback
    ) => {
      try {
        if (!groupId) {
          throw new Error("groupId is required");
        }

        const group = await findGroupMember(
          groupId,
          currentUserId
        );

        if (!group) {
          throw new Error(
            "Group not found or access denied"
          );
        }

        const safeLimit = Math.min(
          200,
          Math.max(
            1,
            Number.parseInt(limit, 10) || 100
          )
        );

        const messages = await GroupMessage.find({
          group: groupId,
        })
          .sort({ createdAt: -1 })
          .limit(safeLimit)
          .populate(
            "sender",
            "name username avatar email"
          )
          .populate({
            path: "replyTo",
            populate: {
              path: "sender",
              select: "name username avatar",
            },
          })
          .lean();

        safeAck(callback, {
          success: true,
          messages: messages.reverse(),
        });
      } catch (error) {
        safeAck(callback, {
          success: false,
          message:
            error.message ||
            "Could not load group messages.",
        });
      }
    }
  );

  // ----------------------------------------------------------
  // START A VOICE OR VIDEO CALL
  // ----------------------------------------------------------

  socket.on(
    "group:call:start",
    async (
      { groupId, type = "voice" } = {},
      callback
    ) => {
      try {
        if (!groupId) {
          throw new Error("groupId is required");
        }

        if (!["voice", "video"].includes(type)) {
          throw new Error(
            "Call type must be voice or video."
          );
        }

        const group = await findGroupMember(
          groupId,
          currentUserId
        );

        if (!group) {
          throw new Error(
            "Group not found or access denied."
          );
        }

        const key = String(groupId);
        const previous = activeCalls.get(key);

        if (
          previous &&
          previous.participants.size > 0
        ) {
          throw new Error(
            "A call is already active in this group."
          );
        }

        const callId = crypto.randomUUID();

        const memberIds = [
          ...new Set(
            (group.members || [])
              .map((member) =>
                normalizeId(member.user)
              )
              .filter(Boolean)
          ),
        ];

        const call = {
          groupId: key,
          callId,
          hostId: currentUserId,
          type,
          memberIds,
          participants: new Map(),
        };

        call.participants.set(
          currentUserId,
          participantFromSocket(
            socket,
            currentUserId
          )
        );

        activeCalls.set(key, call);

        socket.join(groupRoom(key));

        const inviter = publicParticipant(
          call.participants.get(currentUserId)
        );

        for (const memberId of memberIds) {
          if (memberId === currentUserId) {
            continue;
          }

          io.to(userRoom(memberId)).emit(
            "group:call:incoming",
            {
              groupId: key,
              callId,
              callType: type,
              fromUserId: currentUserId,
              fromName: inviter.name,
              from: inviter,
              groupName: group.name,
            }
          );
        }

        safeAck(callback, {
          success: true,
          groupId: key,
          callId,
          type,
          participants: [inviter],
        });
      } catch (error) {
        safeAck(callback, {
          success: false,
          message:
            error.message || "Could not start group call.",
        });
      }
    }
  );

  // ----------------------------------------------------------
  // JOIN AN EXISTING CALL
  // ----------------------------------------------------------

  socket.on(
    "group:call:join",
    async (
      { groupId, callId } = {},
      callback
    ) => {
      try {
        if (!groupId || !callId) {
          throw new Error(
            "groupId and callId are required."
          );
        }

        const group = await findGroupMember(
          groupId,
          currentUserId
        );

        if (!group) {
          throw new Error(
            "Group not found or access denied."
          );
        }

        const key = String(groupId);
        const call = activeCalls.get(key);

        if (
          !call ||
          call.callId !== String(callId)
        ) {
          throw new Error(
            "This group call has ended."
          );
        }

        const alreadyJoined =
          call.participants.has(currentUserId);

        if (
          !alreadyJoined &&
          call.participants.size >=
            MAX_CALL_PARTICIPANTS
        ) {
          throw new Error(
            `This call is full (${MAX_CALL_PARTICIPANTS} participants maximum).`
          );
        }

        const existingParticipants = [
          ...call.participants.values(),
        ]
          .filter(
            (participant) =>
              participant.userId !== currentUserId
          )
          .map(publicParticipant);

        const currentParticipant =
          call.participants.get(currentUserId);

        if (currentParticipant) {
          currentParticipant.sockets.add(socket.id);
        } else {
          call.participants.set(
            currentUserId,
            participantFromSocket(
              socket,
              currentUserId
            )
          );
        }

        socket.join(groupRoom(key));

        const newParticipant = publicParticipant(
          call.participants.get(currentUserId)
        );

        for (const participant of call.participants.values()) {
          if (participant.userId === currentUserId) {
            continue;
          }

          io.to(userRoom(participant.userId)).emit(
            "group:call:participant-joined",
            {
              groupId: key,
              callId: call.callId,
              participant: newParticipant,
            }
          );
        }

        safeAck(callback, {
          success: true,
          groupId: key,
          callId: call.callId,
          type: call.type,
          participants: existingParticipants,
        });
      } catch (error) {
        safeAck(callback, {
          success: false,
          message:
            error.message || "Could not join group call.",
        });
      }
    }
  );

  // ----------------------------------------------------------
  // WEBRTC SIGNALING: SDP OFFERS, ANSWERS, ICE CANDIDATES
  // ----------------------------------------------------------

  socket.on(
    "group:call:signal",
    async ({
      groupId,
      callId,
      toUserId,
      signal,
    } = {}) => {
      try {
        if (
          !groupId ||
          !callId ||
          !toUserId ||
          !signal
        ) {
          return;
        }

        const key = String(groupId);
        const call = activeCalls.get(key);
        const recipientId = String(toUserId);

        if (
          !call ||
          call.callId !== String(callId)
        ) {
          return;
        }

        if (
          !call.participants.has(currentUserId) ||
          !call.participants.has(recipientId)
        ) {
          return;
        }

        const group = await findGroupMember(
          key,
          currentUserId
        );

        if (!group) {
          return;
        }

        io.to(userRoom(recipientId)).emit(
          "group:call:signal",
          {
            groupId: key,
            callId: call.callId,
            fromUserId: currentUserId,
            signal,
          }
        );
      } catch (error) {
        console.error(
          "group:call:signal error:",
          error.message
        );
      }
    }
  );

  // ----------------------------------------------------------
  // DECLINE AN INCOMING CALL
  // ----------------------------------------------------------

  socket.on(
    "group:call:decline",
    async ({ groupId, callId } = {}) => {
      const call = activeCalls.get(
        String(groupId || "")
      );

      if (
        !call ||
        call.callId !== String(callId || "")
      ) {
        return;
      }

      if (!call.memberIds.includes(currentUserId)) {
        return;
      }

      io.to(userRoom(call.hostId)).emit(
        "group:call:declined",
        {
          groupId: call.groupId,
          callId: call.callId,
          userId: currentUserId,
        }
      );
    }
  );

  // ----------------------------------------------------------
  // LEAVE THE CALL
  // ----------------------------------------------------------

  socket.on(
    "group:call:leave",
    async (
      { groupId, callId } = {},
      callback
    ) => {
      try {
        const key = String(groupId || "");
        const call = activeCalls.get(key);

        if (
          !call ||
          call.callId !== String(callId || "")
        ) {
          safeAck(callback, { success: true });
          return;
        }

        const participant =
          call.participants.get(currentUserId);

        if (participant) {
          participant.sockets.delete(socket.id);

          if (participant.sockets.size === 0) {
            call.participants.delete(currentUserId);

            for (const remaining of call.participants.values()) {
              io.to(userRoom(remaining.userId)).emit(
                "group:call:participant-left",
                {
                  groupId: key,
                  callId: call.callId,
                  userId: currentUserId,
                }
              );
            }
          }
        }

        if (call.participants.size === 0) {
          activeCalls.delete(key);

          for (const memberId of call.memberIds) {
            io.to(userRoom(memberId)).emit(
              "group:call:ended",
              {
                groupId: key,
                callId: call.callId,
                message: "The group call ended.",
              }
            );
          }
        }

        safeAck(callback, { success: true });
      } catch (error) {
        safeAck(callback, {
          success: false,
          message:
            error.message || "Could not leave call.",
        });
      }
    }
  );

  // ----------------------------------------------------------
  // END THE CALL FOR EVERYONE
  // ----------------------------------------------------------

  socket.on(
    "group:call:end",
    async (
      { groupId, callId } = {},
      callback
    ) => {
      try {
        const key = String(groupId || "");
        const call = activeCalls.get(key);

        if (
          !call ||
          call.callId !== String(callId || "")
        ) {
          safeAck(callback, { success: true });
          return;
        }

        if (call.hostId !== currentUserId) {
          throw new Error(
            "Only the person who started the call can end it for everyone."
          );
        }

        activeCalls.delete(key);

        for (const memberId of call.memberIds) {
          io.to(userRoom(memberId)).emit(
            "group:call:ended",
            {
              groupId: key,
              callId: call.callId,
              message: "The group call ended.",
            }
          );
        }

        safeAck(callback, { success: true });
      } catch (error) {
        safeAck(callback, {
          success: false,
          message:
            error.message || "Could not end call.",
        });
      }
    }
  );

  // ----------------------------------------------------------
  // HANDLE DISCONNECTS
  // ----------------------------------------------------------

  socket.on("disconnect", () => {
    for (const [key, call] of activeCalls.entries()) {
      const participant =
        call.participants.get(currentUserId);

      if (!participant) {
        continue;
      }

      participant.sockets.delete(socket.id);

      if (participant.sockets.size > 0) {
        continue;
      }

      call.participants.delete(currentUserId);

      for (const remaining of call.participants.values()) {
        io.to(userRoom(remaining.userId)).emit(
          "group:call:participant-left",
          {
            groupId: key,
            callId: call.callId,
            userId: currentUserId,
          }
        );
      }

      if (call.participants.size === 0) {
        activeCalls.delete(key);

        for (const memberId of call.memberIds) {
          io.to(userRoom(memberId)).emit(
            "group:call:ended",
            {
              groupId: key,
              callId: call.callId,
              message: "The group call ended.",
            }
          );
        }
      }
    }
  });
};