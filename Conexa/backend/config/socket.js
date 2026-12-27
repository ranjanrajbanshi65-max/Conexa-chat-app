const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const rules = require("../utils/privacyRules");
const { Session, hashToken } = require("../utils/sessions");

const connectedUsers = new Map();

const getUserId = (socket) => {
  return (
    socket.user?._id?.toString() ||
    socket.user?.id?.toString() ||
    socket.user?.userId?.toString()
  );
};

const conversationRoom = (conversationId) =>
  `conversation:${conversationId}`;

const userRoom = (userId) => `user:${userId}`;

const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: true,
      credentials: true,
    },

    transports: ["websocket", "polling"],
  });

  // ============================================================
  // SOCKET AUTHENTICATION
  // ============================================================

  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(
          /^Bearer\s+/i,
          ""
        );

      if (!authToken) {
        return next(new Error("Authentication token required"));
      }

      if (!process.env.JWT_SECRET) {
        return next(new Error("JWT_SECRET is not configured"));
      }

      const decoded = jwt.verify(
        authToken,
        process.env.JWT_SECRET
      );

      const userId =
        decoded?.id ||
        decoded?._id ||
        decoded?.userId;

      if (!userId) {
        return next(new Error("Invalid authentication token"));
      }

      const user = await User.findById(userId).select(
        "+passwordChangedAt"
      );

      if (!user) {
        return next(new Error("User not found"));
      }

      const changed = user.passwordChangedAt;
      const ended = await Session.exists({ hash: hashToken(authToken), revoked: true });
      if (ended || user.status !== "active" || (changed && decoded.iat < Math.floor(changed.getTime() / 1000))) {
        return next(new Error("Please log in again"));
      }

      socket.user = user;

      next();
    } catch (error) {
      console.error(
        "Socket authentication error:",
        error.message
      );

      next(new Error("Socket authentication failed"));
    }
  });

  // ============================================================
  // CONNECTION
  // ============================================================

  io.on("connection", (socket) => {
    const userId = getUserId(socket);

    if (!userId) {
      socket.disconnect(true);
      return;
    }

    console.log(
      `🔌 Socket connected: ${userId}`
    );

    // ----------------------------------------------------------
    // USER ROOM
    // ----------------------------------------------------------

    socket.join(userRoom(userId));

    // ----------------------------------------------------------
    // TRACK CONNECTIONS
    // ----------------------------------------------------------

    if (!connectedUsers.has(userId)) {
      connectedUsers.set(userId, new Set());
    }

    connectedUsers.get(userId).add(socket.id);

    socket.emit("socket:connected", {
      success: true,
      socketId: socket.id,
      userId,
    });

    rules.sendPresence(io, userId);

    // ==========================================================
    // JOIN CONVERSATION
    // ==========================================================

    socket.on(
      "conversation:join",
      async ({ conversationId }, callback) => {
        try {
          if (!conversationId) {
            throw new Error(
              "conversationId is required"
            );
          }

          const conversation =
            await Conversation.findOne({
              _id: conversationId,
              participants: userId,
            });

          if (!conversation) {
            throw new Error(
              "Conversation not found or access denied"
            );
          }

          const room =
            conversationRoom(conversationId);

          socket.join(room);

          socket.emit("conversation:joined", {
            conversationId,
          });

          if (typeof callback === "function") {
            callback({
              success: true,
              conversationId,
            });
          }
        } catch (error) {
          console.error(
            "conversation:join error:",
            error.message
          );

          if (typeof callback === "function") {
            callback({
              success: false,
              message: error.message,
            });
          }
        }
      }
    );

    // ==========================================================
    // LEAVE CONVERSATION
    // ==========================================================

    socket.on(
      "conversation:leave",
      ({ conversationId }) => {
        if (!conversationId) return;

        socket.leave(
          conversationRoom(conversationId)
        );

        socket.emit("conversation:left", {
          conversationId,
        });
      }
    );

    // ==========================================================
    // TYPING START
    // ==========================================================

    socket.on(
      "typing:start",
      async ({ conversationId }) => {
        try {
          if (!conversationId) return;

          const conversation =
            await Conversation.findOne({
              _id: conversationId,
              participants: userId,
            });

          if (!conversation) return;

          if ((await rules.getValues(userId)).privacy_typing_indicator === false) return;

          socket
            .to(conversationRoom(conversationId))
            .emit("typing:start", {
              conversationId,
              user: {
                _id: userId,
                name: socket.user.name,
                username: socket.user.username,
                avatar: socket.user.avatar,
              },
            });
        } catch (error) {
          console.error(
            "typing:start error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // TYPING STOP
    // ==========================================================

    socket.on(
      "typing:stop",
      async ({ conversationId }) => {
        try {
          if (!conversationId) return;

          socket
            .to(conversationRoom(conversationId))
            .emit("typing:stop", {
              conversationId,
              userId,
            });
        } catch (error) {
          console.error(
            "typing:stop error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // MESSAGE DELIVERED
    // ==========================================================

    socket.on(
      "message:delivered",
      async ({ messageId }) => {
        try {
          if (!messageId) return;

          const message =
            await Message.findById(messageId);

          if (!message) return;

          const conversation =
            await Conversation.findOne({
              _id: message.conversation,
              participants: userId,
            });

          if (!conversation) return;

          const alreadyDelivered =
            message.deliveredTo.some(
              (id) => id.toString() === userId
            );

          if (!alreadyDelivered) {
            message.deliveredTo.push(userId);
            await message.save();
          }

          io.to(
            conversationRoom(
              message.conversation.toString()
            )
          ).emit("message:delivered", {
            messageId: message._id,
            conversationId: message.conversation,
            userId,
          });
        } catch (error) {
          console.error(
            "message:delivered error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // MESSAGE READ
    // ==========================================================

    socket.on(
      "message:read",
      async ({ messageId }) => {
        try {
          if (!messageId) return;

          const message =
            await Message.findById(messageId);

          if (!message) return;

          const conversation =
            await Conversation.findOne({
              _id: message.conversation,
              participants: userId,
            });

          if (!conversation) return;

          const alreadyRead =
            message.readBy.some(
              (id) => id.toString() === userId
            );

          if (!alreadyRead) {
            message.readBy.push(userId);
            await message.save();
          }

          if ((await rules.getValues(userId)).privacy_read_receipts === false) return;

          io.to(
            conversationRoom(
              message.conversation.toString()
            )
          ).emit("message:read", {
            messageId: message._id,
            conversationId: message.conversation,
            userId,
          });
        } catch (error) {
          console.error(
            "message:read error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // MESSAGE SEND
    // ==========================================================

    socket.on(
      "message:send",
      async (
        {
          conversationId,
          type = "text",
          content = "",
          replyTo = null,
          mentions = [],
          metadata = {},
        },
        callback
      ) => {
        try {
          if (!conversationId) {
            throw new Error(
              "conversationId is required"
            );
          }

          if (
            type === "text" &&
            !String(content).trim()
          ) {
            throw new Error(
              "Message content is required"
            );
          }

          const conversation =
            await Conversation.findOne({
              _id: conversationId,
              participants: userId,
            });

          if (!conversation) {
            throw new Error(
              "Conversation not found or access denied"
            );
          }

          const reason = await rules.blockReason(userId, conversation);
          if (reason) throw new Error(reason);

          const message =
            await Message.create({
              conversation: conversationId,
              sender: userId,
              type,
              content:
                typeof content === "string"
                  ? content.trim()
                  : content,
              replyTo: replyTo || null,
              mentions,
              metadata,
              deliveredTo: [userId],
            });

          await Conversation.findByIdAndUpdate(
            conversationId,
            {
              lastMessage: message._id,
              lastMessageAt: message.createdAt,
            }
          );

          const populatedMessage =
            await Message.findById(message._id)
              .populate(
                "sender",
                "name username avatar email"
              )
              .populate({
                path: "replyTo",
                populate: {
                  path: "sender",
                  select:
                    "name username avatar",
                },
              })
              .populate("attachments");

          io.to(
            conversationRoom(conversationId)
          ).emit("message:new", {
            message: populatedMessage,
          });

          if (typeof callback === "function") {
            callback({
              success: true,
              message: populatedMessage,
            });
          }
        } catch (error) {
          console.error(
            "message:send error:",
            error.message
          );

          if (typeof callback === "function") {
            callback({
              success: false,
              message: error.message,
            });
          }
        }
      }
    );

    // ==========================================================
    // MESSAGE EDIT
    // ==========================================================

    socket.on(
      "message:edit",
      async (
        { messageId, content },
        callback
      ) => {
        try {
          if (!messageId) {
            throw new Error(
              "messageId is required"
            );
          }

          if (!String(content || "").trim()) {
            throw new Error(
              "Message content is required"
            );
          }

          const message =
            await Message.findOne({
              _id: messageId,
              sender: userId,
              deletedForEveryone: false,
            });

          if (!message) {
            throw new Error(
              "Message not found or access denied"
            );
          }

          message.content =
            String(content).trim();

          message.edited = true;
          message.editedAt = new Date();

          await message.save();

          io.to(
            conversationRoom(
              message.conversation.toString()
            )
          ).emit("message:edited", {
            messageId: message._id,
            conversationId:
              message.conversation,
            content: message.content,
            edited: true,
            editedAt: message.editedAt,
          });

          if (typeof callback === "function") {
            callback({
              success: true,
            });
          }
        } catch (error) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: error.message,
            });
          }
        }
      }
    );

    // ==========================================================
    // MESSAGE DELETE FOR EVERYONE
    // ==========================================================

    socket.on(
      "message:delete",
      async (
        { messageId },
        callback
      ) => {
        try {
          const message =
            await Message.findOne({
              _id: messageId,
              sender: userId,
            });

          if (!message) {
            throw new Error(
              "Message not found or access denied"
            );
          }

          message.deletedForEveryone = true;
          message.content =
            "This message was deleted";

          await message.save();

          io.to(
            conversationRoom(
              message.conversation.toString()
            )
          ).emit("message:deleted", {
            messageId: message._id,
            conversationId:
              message.conversation,
            deletedForEveryone: true,
          });

          if (typeof callback === "function") {
            callback({
              success: true,
            });
          }
        } catch (error) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: error.message,
            });
          }
        }
      }
    );

    // ==========================================================
    // REACTION
    // ==========================================================

    socket.on(
      "message:reaction",
      async (
        { messageId, emoji },
        callback
      ) => {
        try {
          if (!messageId || !emoji) {
            throw new Error(
              "messageId and emoji are required"
            );
          }

          const message =
            await Message.findById(messageId);

          if (!message) {
            throw new Error(
              "Message not found"
            );
          }

          const conversation =
            await Conversation.findOne({
              _id: message.conversation,
              participants: userId,
            });

          if (!conversation) {
            throw new Error(
              "Access denied"
            );
          }

          const existingIndex =
            message.reactions.findIndex(
              (reaction) =>
                reaction.user.toString() ===
                userId
            );

          if (existingIndex >= 0) {
            if (
              message.reactions[existingIndex]
                .emoji === emoji
            ) {
              message.reactions.splice(
                existingIndex,
                1
              );
            } else {
              message.reactions[
                existingIndex
              ].emoji = emoji;
            }
          } else {
            message.reactions.push({
              user: userId,
              emoji,
              createdAt: new Date(),
            });
          }

          await message.save();

          io.to(
            conversationRoom(
              message.conversation.toString()
            )
          ).emit("message:reaction", {
            messageId: message._id,
            conversationId:
              message.conversation,
            reactions: message.reactions,
          });

          if (typeof callback === "function") {
            callback({
              success: true,
              reactions: message.reactions,
            });
          }
        } catch (error) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: error.message,
            });
          }
        }
      }
    );

    // ==========================================================
    // DISCONNECT
    // ==========================================================

    socket.on("disconnect", () => {
      console.log(
        `🔌 Socket disconnected: ${userId}`
      );

      const userSockets =
        connectedUsers.get(userId);

      if (userSockets) {
        userSockets.delete(socket.id);

        if (userSockets.size === 0) {
          connectedUsers.delete(userId);

          io.emit("presence:update", {
            userId,
            online: false,
          });
        }
      }
    });
  });

  // ============================================================
  // HELPERS
  // ============================================================

  io.getOnlineUsers = () =>
    Array.from(connectedUsers.keys());

  io.isUserOnline = (userId) =>
    connectedUsers.has(userId.toString());

  rules.watchSchedules(io, connectedUsers);

  return io;
};

module.exports = initializeSocket;