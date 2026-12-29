const mongoose = require("mongoose");

const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");

const MODERATORS = ["owner", "admin", "moderator"];
const CLIENT_TYPES = ["text", "image", "video", "audio", "file"];

const isId = (value) => mongoose.Types.ObjectId.isValid(value);

const getUserId = (req) =>
  (req.user?.userId || req.user?.id || req.user?._id)?.toString();

const fail = (status, message) =>
  Object.assign(new Error(message), { status });

// Wraps a handler so every error returns the same JSON shape.
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res, getUserId(req));
  } catch (error) {
    if (!error.status) console.error("Group message error:", error);

    res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : "Something went wrong.",
    });
  }
};

// Private channels are limited to the owner and admins.
function canAccessChannel(group, channelId, userId) {
  const channel = group.channels.id(channelId);
  if (!channel || !channel.isPrivate) return true;

  const member = group.getMember(userId);
  return Boolean(member) && ["owner", "admin"].includes(member.role);
}

async function requireGroup(groupId, userId) {
  if (!isId(groupId)) throw fail(400, "Invalid group ID.");

  const group = await Group.findOne({
    _id: groupId,
    members: { $elemMatch: { user: userId, banned: { $ne: true } } },
    isActive: true,
  });

  if (!group) throw fail(403, "You are not a member of this group.");
  return group;
}

// Loads a message only if the user may currently see it.
async function requireMessage(messageId, userId) {
  if (!isId(messageId)) throw fail(400, "Invalid message ID.");

  const message = await GroupMessage.findById(messageId);
  if (!message || message.deleted) throw fail(404, "Message not found.");

  const group = await requireGroup(message.group, userId);
  if (!canAccessChannel(group, message.channel, userId)) {
    throw fail(403, "You do not have access to this channel.");
  }

  return { message, group };
}

const populate = (query) =>
  query.populate("sender", "name username avatar").populate({
    path: "replyTo",
    select: "content type sender deleted",
    populate: { path: "sender", select: "name username avatar" },
  });

// Sends a live event to each member who can see the channel.
function broadcast(req, group, channelId, event, payload) {
  const io = req.app.get("io");
  if (!io) return;

  const rooms = group.members
    .filter((m) => !m.banned && canAccessChannel(group, channelId, m.user))
    .map((m) => `user:${m.user}`);

  if (rooms.length) {
    io.to(rooms).emit(event, { groupId: String(group._id), ...payload });
  }
}

async function sendUpdated(req, res, group, message) {
  const updated = await populate(GroupMessage.findById(message._id));

  broadcast(req, group, message.channel, "group:message:updated", {
    message: updated,
  });

  res.json({ success: true, message: updated });
}

// Messages in a group the user is allowed to see.
function visibleQuery(group, channel, userId) {
  const query = {
    group: group._id,
    deleted: false,
    hiddenFor: { $ne: userId },
  };

  if (channel) {
    if (typeof channel !== "string" || !group.channels.id(channel)) {
      throw fail(404, "Channel not found.");
    }
    if (!canAccessChannel(group, channel, userId)) {
      throw fail(403, "You do not have access to this channel.");
    }
    query.channel = channel;
  } else {
    const hidden = group.channels
      .filter((c) => !canAccessChannel(group, c._id, userId))
      .map((c) => c._id);
    if (hidden.length) query.channel = { $nin: hidden };
  }

  return query;
}

exports.listMessages = handle(async (req, res, userId) => {
  const group = await requireGroup(req.params.groupId, userId);
  const query = visibleQuery(group, req.query.channel, userId);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

  const messages = await populate(GroupMessage.find(query))
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  res.json({ success: true, messages: messages.reverse() });
});

exports.listPinned = handle(async (req, res, userId) => {
  const group = await requireGroup(req.params.groupId, userId);
  const query = visibleQuery(group, req.query.channel, userId);

  const messages = await populate(
    GroupMessage.find({ ...query, pinned: true })
  )
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, messages });
});

exports.sendMessage = handle(async (req, res, userId) => {
  const {
    channel,
    type = "text",
    content = "",
    mediaUrl = "",
    fileName = "",
    replyTo = null,
  } = req.body;

  const group = await requireGroup(req.params.groupId, userId);

  if (!channel) throw fail(400, "Channel is required.");
  if (!group.channels.id(channel)) throw fail(404, "Channel not found.");
  if (!canAccessChannel(group, channel, userId)) {
    throw fail(403, "You do not have access to this channel.");
  }
  if (!CLIENT_TYPES.includes(type)) throw fail(400, "Invalid message type.");

  const text = String(content || "").trim();
  if (type === "text" && !text) throw fail(400, "Message content is required.");
  if (type !== "text" && !mediaUrl) throw fail(400, "A file is required.");
  if (text.length > 5000) throw fail(400, "Message is too long.");

  // A reply must point to a message in the same group and channel.
  if (replyTo) {
    const original =
      isId(replyTo) &&
      (await GroupMessage.exists({
        _id: replyTo,
        group: group._id,
        channel,
        deleted: false,
      }));
    if (!original) {
      throw fail(400, "The message you are replying to was not found.");
    }
  }

  const created = await GroupMessage.create({
    group: group._id,
    channel,
    sender: userId,
    type,
    content: text,
    mediaUrl,
    fileName,
    replyTo: replyTo || null,
  });

  await Group.findByIdAndUpdate(group._id, { lastActivityAt: new Date() });

  const message = await populate(GroupMessage.findById(created._id));
  broadcast(req, group, channel, "group:message", { message });

  res.status(201).json({ success: true, message });
});

exports.editMessage = handle(async (req, res, userId) => {
  const { message, group } = await requireMessage(req.params.messageId, userId);

  if (String(message.sender) !== userId) {
    throw fail(403, "You can only edit your own messages.");
  }

  const content = String(req.body.content || "").trim();
  if (!content) throw fail(400, "Message content cannot be empty.");
  if (content.length > 5000) throw fail(400, "Message is too long.");

  message.content = content;
  message.edited = true;
  await message.save();

  await sendUpdated(req, res, group, message);
});

// Add, change or remove (same emoji again) your reaction.
exports.react = handle(async (req, res, userId) => {
  const { emoji } = req.body;
  if (typeof emoji !== "string" || !emoji || emoji.length > 16) {
    throw fail(400, "An emoji is required.");
  }

  const { message, group } = await requireMessage(req.params.messageId, userId);

  const index = message.reactions.findIndex((r) => String(r.user) === userId);

  if (index === -1) message.reactions.push({ user: userId, emoji });
  else if (message.reactions[index].emoji === emoji) {
    message.reactions.splice(index, 1);
  } else message.reactions[index].emoji = emoji;

  await message.save();
  await sendUpdated(req, res, group, message);
});

exports.pin = handle(async (req, res, userId) => {
  const { message, group } = await requireMessage(req.params.messageId, userId);

  if (!MODERATORS.includes(group.getMember(userId)?.role)) {
    throw fail(403, "Only admins and moderators can pin messages.");
  }

  message.pinned = req.body.pinned !== false;
  await message.save();

  await sendUpdated(req, res, group, message);
});

// ?for=me hides it for you; otherwise it is removed for everyone.
exports.deleteMessage = handle(async (req, res, userId) => {
  const { message, group } = await requireMessage(req.params.messageId, userId);

  if (req.query.for === "me") {
    await GroupMessage.updateOne(
      { _id: message._id },
      { $addToSet: { hiddenFor: userId } }
    );
    return res.json({ success: true, message: "Message removed for you." });
  }

  const own = String(message.sender) === userId;
  if (!own && !MODERATORS.includes(group.getMember(userId)?.role)) {
    throw fail(403, "You do not have permission to delete this message.");
  }

  message.deleted = true;
  message.pinned = false;
  message.content = "";
  message.mediaUrl = "";
  message.fileName = "";
  await message.save();

  broadcast(req, group, message.channel, "group:message:deleted", {
    messageId: String(message._id),
  });

  res.json({ success: true, message: "Message deleted." });
});