const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const rules = require("../utils/privacyRules");

const USER_FIELDS = "name fullName username email avatar profilePicture photo";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const emitToUsers = (req, userIds, event, payload) => {
  try {
    const io = req.app.get("io");
    if (!io) return;
    userIds.forEach((id) => {
      io.to(`user:${String(id)}`).emit(event, payload);
      io.to(String(id)).emit(event, payload);
    });
  } catch (err) {
    console.error("Socket emit failed:", err.message);
  }
};

const getParticipantConversation = async (conversationId, userId) => {
  if (!isValidId(conversationId)) return null;
  return Conversation.findOne({ _id: conversationId, participants: userId });
};

// GET /api/messages/conversations
const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate("participants", USER_FIELDS)
      .populate({
        path: "lastMessage",
        populate: { path: "sender", select: USER_FIELDS },
      })
      .sort({ pinned: -1, lastMessageAt: -1, updatedAt: -1 });

    res.json({ success: true, conversations });
  } catch (error) {
    console.error("getConversations error:", error);
    res.status(500).json({ message: "Failed to load conversations" });
  }
};

// POST /api/messages/conversations/direct
const getOrCreateDirectConversation = async (req, res) => {
  try {
    const otherId =
      req.body.userId || req.body.participantId || req.body.recipientId;

    if (!isValidId(otherId)) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    if (String(otherId) === String(req.user._id)) {
      return res
        .status(400)
        .json({ message: "You cannot chat with yourself" });
    }

    let conversation = await Conversation.findOne({
      type: "direct",
      participants: { $all: [req.user._id, otherId], $size: 2 },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        type: "direct",
        participants: [req.user._id, otherId],
        createdBy: req.user._id,
      });
    }

    conversation = await Conversation.findById(conversation._id)
      .populate("participants", USER_FIELDS)
      .populate("lastMessage");

    res.json({ success: true, conversation });
  } catch (error) {
    console.error("getOrCreateDirectConversation error:", error);
    res.status(500).json({ message: "Failed to open conversation" });
  }
};

// GET /api/messages/conversations/:conversationId
const getMessages = async (req, res) => {
  try {
    const conversation = await getParticipantConversation(
      req.params.conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const messages = await Message.find({
      conversation: conversation._id,
      deletedFor: { $ne: req.user._id },
    })
      .populate("sender", USER_FIELDS)
      .sort({ createdAt: 1 });

    res.json({ success: true, messages: await rules.hideReads(messages, req.user._id) });
  } catch (error) {
    console.error("getMessages error:", error);
    res.status(500).json({ message: "Failed to load messages" });
  }
};

// POST /api/messages
const sendMessage = async (req, res) => {
  try {
    const { conversationId, type = "text", replyTo } = req.body;
    const text = (req.body.text ?? req.body.content ?? "").toString().trim();

    if (!text) {
      return res.status(400).json({ message: "Message text is required" });
    }

    const conversation = await getParticipantConversation(
      conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    // Blocked users and "who can send messages"
    const reason = await rules.blockReason(req.user._id, conversation);
    if (reason) return res.status(403).json({ message: reason });

    let message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      text,
      type,
      replyTo: replyTo && isValidId(replyTo) ? replyTo : null,
      readBy: [req.user._id],
    });

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    message = await message.populate("sender", USER_FIELDS);

    emitToUsers(req, conversation.participants, "message:new", {
      conversationId: String(conversation._id),
      message,
    });
    emitToUsers(req, conversation.participants, "newMessage", message);

    res.status(201).json({ success: true, message });
  } catch (error) {
    console.error("sendMessage error:", error);
    res.status(500).json({ message: "Failed to send message" });
  }
};

// PATCH /api/messages/:messageId
const editMessage = async (req, res) => {
  try {
    const text = (req.body.text ?? req.body.content ?? "").toString().trim();

    if (!text) {
      return res.status(400).json({ message: "Message text is required" });
    }

    if (!isValidId(req.params.messageId)) {
      return res.status(400).json({ message: "Invalid message id" });
    }

    const message = await Message.findById(req.params.messageId);

    if (!message || message.deletedForEveryone) {
      return res.status(404).json({ message: "Message not found" });
    }

    if (String(message.sender) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ message: "You can only edit your own messages" });
    }

    message.text = text;
    message.edited = true;
    message.editedAt = new Date();
    await message.save();

    await message.populate("sender", USER_FIELDS);

    res.json({ success: true, message });
  } catch (error) {
    console.error("editMessage error:", error);
    res.status(500).json({ message: "Failed to edit message" });
  }
};

// DELETE /api/messages/:messageId/everyone
const deleteMessageForEveryone = async (req, res) => {
  try {
    if (!isValidId(req.params.messageId)) {
      return res.status(400).json({ message: "Invalid message id" });
    }

    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    if (String(message.sender) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ message: "You can only delete your own messages" });
    }

    message.deletedForEveryone = true;
    message.text = "";
    await message.save();

    res.json({ success: true, message });
  } catch (error) {
    console.error("deleteMessageForEveryone error:", error);
    res.status(500).json({ message: "Failed to delete message" });
  }
};

// DELETE /api/messages/:messageId/me
const deleteMessageForMe = async (req, res) => {
  try {
    if (!isValidId(req.params.messageId)) {
      return res.status(400).json({ message: "Invalid message id" });
    }

    const message = await Message.findByIdAndUpdate(
      req.params.messageId,
      { $addToSet: { deletedFor: req.user._id } },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("deleteMessageForMe error:", error);
    res.status(500).json({ message: "Failed to delete message" });
  }
};

// POST /api/messages/conversations/:conversationId/read
const markConversationRead = async (req, res) => {
  try {
    const conversation = await getParticipantConversation(
      req.params.conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    await Message.updateMany(
      {
        conversation: conversation._id,
        sender: { $ne: req.user._id },
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id } }
    );

    res.json({ success: true });
  } catch (error) {
    console.error("markConversationRead error:", error);
    res.status(500).json({ message: "Failed to mark as read" });
  }
};

// POST /api/messages/:messageId/reaction
const toggleReaction = async (req, res) => {
  try {
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({ message: "Emoji is required" });
    }

    if (!isValidId(req.params.messageId)) {
      return res.status(400).json({ message: "Invalid message id" });
    }

    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    const conversation = await getParticipantConversation(
      message.conversation,
      req.user._id
    );

    if (!conversation) {
      return res.status(403).json({ message: "Not allowed" });
    }

    const existing = message.reactions.find(
      (r) => String(r.user) === String(req.user._id)
    );

    if (existing && existing.emoji === emoji) {
      message.reactions = message.reactions.filter(
        (r) => String(r.user) !== String(req.user._id)
      );
    } else if (existing) {
      existing.emoji = emoji;
    } else {
      message.reactions.push({ user: req.user._id, emoji });
    }

    await message.save();

    res.json({ success: true, message });
  } catch (error) {
    console.error("toggleReaction error:", error);
    res.status(500).json({ message: "Failed to update reaction" });
  }
};

module.exports = {
  getConversations,
  getOrCreateDirectConversation,
  getMessages,
  sendMessage,
  editMessage,
  deleteMessageForEveryone,
  deleteMessageForMe,
  markConversationRead,
  toggleReaction,
};