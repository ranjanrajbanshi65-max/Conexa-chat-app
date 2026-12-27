const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");

const getUserId = (socket) => {
  return (
    socket.user?._id?.toString() ||
    socket.user?.id?.toString() ||
    socket.user?.userId?.toString()
  );
};

const groupRoom = (groupId) => {
  return `group:${groupId}`;
};

const findGroupMember = async (groupId, userId) => {
  return Group.findOne({
    _id: groupId,
    isActive: true,
    members: {
      $elemMatch: {
        user: userId,
        banned: false,
      },
    },
  });
};

const registerGroupSocket = (io) => {
  /*
   * IMPORTANT:
   *
   * This does NOT create another Socket.IO server.
   *
   * Your existing config/socket.js already authenticates
   * the user and creates socket.user.
   *
   * This function only adds group events to that
   * existing Socket.IO connection.
   */

  io.on("connection", (socket) => {
    const userId = getUserId(socket);

    if (!userId) {
      return;
    }

    // ==========================================================
    // GROUP JOIN
    // ==========================================================

    socket.on("group:join", async ({ groupId }, callback) => {
      try {
        if (!groupId) {
          throw new Error("groupId is required");
        }

        const group = await findGroupMember(
          groupId,
          userId
        );

        if (!group) {
          throw new Error(
            "Group not found or you are not a member"
          );
        }

        const room = groupRoom(groupId);

        socket.join(room);

        socket.emit("group:joined", {
          groupId,
        });

        socket.to(room).emit("group:member-online", {
          groupId,
          userId,
        });

        if (typeof callback === "function") {
          callback({
            success: true,
            groupId,
          });
        }
      } catch (error) {
        console.error(
          "group:join error:",
          error.message
        );

        if (typeof callback === "function") {
          callback({
            success: false,
            message: error.message,
          });
        }
      }
    });

    // ==========================================================
    // GROUP LEAVE
    // ==========================================================

    socket.on("group:leave", async ({ groupId }, callback) => {
      try {
        if (!groupId) {
          throw new Error("groupId is required");
        }

        const group = await findGroupMember(
          groupId,
          userId
        );

        if (!group) {
          throw new Error(
            "Group not found or you are not a member"
          );
        }

        const room = groupRoom(groupId);

        socket.leave(room);

        socket.to(room).emit("group:member-offline", {
          groupId,
          userId,
        });

        socket.emit("group:left", {
          groupId,
        });

        if (typeof callback === "function") {
          callback({
            success: true,
            groupId,
          });
        }
      } catch (error) {
        console.error(
          "group:leave error:",
          error.message
        );

        if (typeof callback === "function") {
          callback({
            success: false,
            message: error.message,
          });
        }
      }
    });

    // ==========================================================
    // GROUP TYPING START
    // ==========================================================

    socket.on(
      "group:typing:start",
      async ({ groupId, channelId }) => {
        try {
          if (!groupId) {
            return;
          }

          const group = await findGroupMember(
            groupId,
            userId
          );

          if (!group) {
            return;
          }

          socket
            .to(groupRoom(groupId))
            .emit("group:typing:start", {
              groupId,
              channelId: channelId || null,
              user: {
                _id: userId,
                name: socket.user.name,
                username: socket.user.username,
                avatar: socket.user.avatar,
              },
            });
        } catch (error) {
          console.error(
            "group:typing:start error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // GROUP TYPING STOP
    // ==========================================================

    socket.on(
      "group:typing:stop",
      async ({ groupId, channelId }) => {
        try {
          if (!groupId) {
            return;
          }

          const group = await findGroupMember(
            groupId,
            userId
          );

          if (!group) {
            return;
          }

          socket
            .to(groupRoom(groupId))
            .emit("group:typing:stop", {
              groupId,
              channelId: channelId || null,
              userId,
            });
        } catch (error) {
          console.error(
            "group:typing:stop error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // GROUP MESSAGE
    // ==========================================================

    socket.on(
      "group:message",
      async (
        {
          groupId,
          channelId = null,
          type = "text",
          content = "",
          mediaUrl = "",
          fileName = "",
          replyTo = null,
        },
        callback
      ) => {
        try {
          if (!groupId) {
            throw new Error(
              "groupId is required"
            );
          }

          if (
            type === "text" &&
            !String(content || "").trim()
          ) {
            throw new Error(
              "Message content is required"
            );
          }

          const group = await findGroupMember(
            groupId,
            userId
          );

          if (!group) {
            throw new Error(
              "Group not found or access denied"
            );
          }

          // ------------------------------------------------------
          // CHANNEL ACCESS
          // ------------------------------------------------------

          if (channelId) {
            const channel =
              group.channels.id(channelId);

            if (!channel) {
              throw new Error(
                "Channel not found"
              );
            }

            if (channel.isPrivate) {
              const member =
                group.members.find(
                  (item) =>
                    item.user.toString() ===
                    userId
                );

              if (
                !member ||
                !["owner", "admin"].includes(
                  member.role
                )
              ) {
                throw new Error(
                  "You do not have access to this private channel"
                );
              }
            }
          }

          // ------------------------------------------------------
          // CREATE MESSAGE
          // ------------------------------------------------------

          const message =
            await GroupMessage.create({
              group: groupId,
              channel: channelId || null,
              sender: userId,
              type,
              content:
                typeof content === "string"
                  ? content.trim()
                  : content,
              mediaUrl,
              fileName,
              replyTo: replyTo || null,
            });

          // ------------------------------------------------------
          // UPDATE GROUP ACTIVITY
          // ------------------------------------------------------

          await Group.findByIdAndUpdate(
            groupId,
            {
              lastActivityAt: new Date(),
            }
          );

          // ------------------------------------------------------
          // POPULATE MESSAGE
          // ------------------------------------------------------

          const populatedMessage =
            await GroupMessage.findById(
              message._id
            )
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
              });

          // ------------------------------------------------------
          // BROADCAST
          // ------------------------------------------------------

          io.to(groupRoom(groupId)).emit(
            "group:new-message",
            {
              message: populatedMessage,
            }
          );

          // ------------------------------------------------------
          // CALLBACK
          // ------------------------------------------------------

          if (typeof callback === "function") {
            callback({
              success: true,
              message: populatedMessage,
            });
          }
        } catch (error) {
          console.error(
            "group:message error:",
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
    // GROUP MESSAGE READ
    // ==========================================================

    socket.on(
      "group:message:read",
      async ({ messageId, groupId }) => {
        try {
          if (!messageId || !groupId) {
            return;
          }

          const group =
            await findGroupMember(
              groupId,
              userId
            );

          if (!group) {
            return;
          }

          const message =
            await GroupMessage.findOne({
              _id: messageId,
              group: groupId,
            });

          if (!message) {
            return;
          }

          const alreadyRead =
            message.readBy.some(
              (item) =>
                item.user.toString() ===
                userId
            );

          if (!alreadyRead) {
            message.readBy.push({
              user: userId,
              readAt: new Date(),
            });

            await message.save();
          }

          io.to(groupRoom(groupId)).emit(
            "group:message:read",
            {
              messageId,
              groupId,
              userId,
            }
          );
        } catch (error) {
          console.error(
            "group:message:read error:",
            error.message
          );
        }
      }
    );

    // ==========================================================
    // GROUP MESSAGE DELETE
    // ==========================================================

    socket.on(
      "group:message:delete",
      async (
        { messageId, groupId },
        callback
      ) => {
        try {
          if (!messageId || !groupId) {
            throw new Error(
              "messageId and groupId are required"
            );
          }

          const group =
            await findGroupMember(
              groupId,
              userId
            );

          if (!group) {
            throw new Error(
              "Group access denied"
            );
          }

          const message =
            await GroupMessage.findOne({
              _id: messageId,
              group: groupId,
            });

          if (!message) {
            throw new Error(
              "Message not found"
            );
          }

          const member =
            group.members.find(
              (item) =>
                item.user.toString() ===
                userId
            );

          const canDelete =
            message.sender.toString() ===
              userId ||
            ["owner", "admin", "moderator"].includes(
              member?.role
            );

          if (!canDelete) {
            throw new Error(
              "You do not have permission to delete this message"
            );
          }

          message.deleted = true;
          message.content =
            "This message was deleted";

          await message.save();

          io.to(groupRoom(groupId)).emit(
            "group:message:deleted",
            {
              messageId,
              groupId,
            }
          );

          if (typeof callback === "function") {
            callback({
              success: true,
            });
          }
        } catch (error) {
          console.error(
            "group:message:delete error:",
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
  });
};

module.exports = registerGroupSocket;