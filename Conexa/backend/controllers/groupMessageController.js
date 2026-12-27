const mongoose = require("mongoose");

const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");

function getUserId(req) {
  return (
    req.user?.userId ||
    req.user?.id ||
    req.user?._id
  );
}

async function getAuthorizedGroup(groupId, userId) {
  return Group.findOne({
    _id: groupId,
    "members.user": userId,
    isActive: true,
  });
}

exports.listMessages = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID.",
      });
    }

    const group = await getAuthorizedGroup(
      req.params.groupId,
      userId
    );

    if (!group) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this group.",
      });
    }

    const query = {
      group: req.params.groupId,
      deleted: false,
    };

    if (req.query.channel) {
      query.channel = req.query.channel;
    }

    const limit = Math.min(
      Math.max(Number(req.query.limit) || 50, 1),
      100
    );

    const messages = await GroupMessage.find(query)
      .populate("sender", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    messages.reverse();

    return res.json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("List group messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load group messages.",
    });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const userId = getUserId(req);

    const {
      channel,
      type = "text",
      content = "",
      mediaUrl = "",
      fileName = "",
      replyTo = null,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID.",
      });
    }

    const group = await getAuthorizedGroup(
      req.params.groupId,
      userId
    );

    if (!group) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this group.",
      });
    }

    if (!channel) {
      return res.status(400).json({
        success: false,
        message: "Channel is required.",
      });
    }

    const groupChannel = group.channels.id(channel);

    if (!groupChannel) {
      return res.status(404).json({
        success: false,
        message: "Channel not found.",
      });
    }

    if (groupChannel.isPrivate) {
      const member = group.getMember(userId);

      if (
        !member ||
        !["owner", "admin"].includes(member.role)
      ) {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this channel.",
        });
      }
    }

    if (type === "text" && !String(content).trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content is required.",
      });
    }

    const message = await GroupMessage.create({
      group: req.params.groupId,
      channel,
      sender: userId,
      type,
      content: String(content || "").trim(),
      mediaUrl,
      fileName,
      replyTo: replyTo || null,
    });

    await Group.findByIdAndUpdate(req.params.groupId, {
      lastActivityAt: new Date(),
    });

    const populatedMessage =
      await GroupMessage.findById(message._id).populate(
        "sender",
        "name username avatar"
      );

    return res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Send group message error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message || "Unable to send group message.",
    });
  }
};

exports.editMessage = async (req, res) => {
  try {
    const userId = getUserId(req);

    const message = await GroupMessage.findById(
      req.params.messageId
    );

    if (!message || message.deleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    if (String(message.sender) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own messages.",
      });
    }

    const content = String(
      req.body.content || ""
    ).trim();

    if (!content) {
      return res.status(400).json({
        success: false,
        message: "Message content cannot be empty.",
      });
    }

    message.content = content;
    message.edited = true;

    await message.save();

    return res.json({
      success: true,
      message,
    });
  } catch (error) {
    console.error("Edit group message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to edit message.",
    });
  }
};

exports.deleteMessage = async (req, res) => {
  try {
    const userId = getUserId(req);

    const message = await GroupMessage.findById(
      req.params.messageId
    );

    if (!message || message.deleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const group = await Group.findOne({
      _id: message.group,
      "members.user": userId,
      isActive: true,
    });

    if (!group) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this group.",
      });
    }

    const member = group.getMember(userId);

    const isOwnerOfMessage =
      String(message.sender) === String(userId);

    const canModerate =
      member &&
      ["owner", "admin", "moderator"].includes(member.role);

    if (!isOwnerOfMessage && !canModerate) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to delete this message.",
      });
    }

    message.deleted = true;
    message.content = "";
    message.mediaUrl = "";

    await message.save();

    return res.json({
      success: true,
      message: "Message deleted.",
    });
  } catch (error) {
    console.error("Delete group message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete message.",
    });
  }
};