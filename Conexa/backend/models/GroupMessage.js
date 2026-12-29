const mongoose = require("mongoose");

const userRef = {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
};

const readBySchema = new mongoose.Schema(
  { user: userRef, readAt: { type: Date, default: Date.now } },
  { _id: false }
);

const reactionSchema = new mongoose.Schema(
  { user: userRef, emoji: { type: String, required: true, maxlength: 16 } },
  { _id: false }
);

// Photo, video, GIF or voice note. Only present when the message has media.
const attachmentSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      maxlength: 2048,
      // Allow only our own uploads or an https link (for GIFs).
      validate: {
        validator: (value) =>
          typeof value === "string" &&
          (value.startsWith("/uploads/group-media/") ||
            /^https:\/\//i.test(value)),
        message: "Invalid attachment URL",
      },
    },
    kind: {
      type: String,
      enum: ["image", "gif", "video", "audio"],
      required: true,
    },
    mimeType: { type: String, default: "", maxlength: 100 },
    name: { type: String, default: "", maxlength: 255 },
    size: { type: Number, default: 0, min: 0 },
    duration: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const groupMessageSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    channel: { type: mongoose.Schema.Types.ObjectId, default: null },
    sender: userRef,
    type: {
      type: String,
      enum: ["text", "image", "gif", "video", "audio", "file", "system"],
      default: "text",
    },
    content: { type: String, maxlength: 5000, default: "" },

    // Photo, video, GIF or voice note data.
    attachment: { type: attachmentSchema, default: null },

    // Older fields, kept so existing code keeps working.
    mediaUrl: { type: String, default: "" },
    fileName: { type: String, default: "" },

    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GroupMessage",
      default: null,
    },
    edited: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    readBy: { type: [readBySchema], default: [] },
    reactions: { type: [reactionSchema], default: [] },
    // Users who chose "delete for me". Never sent to the browser.
    hiddenFor: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

groupMessageSchema.index({ group: 1, createdAt: 1 });
groupMessageSchema.index({ group: 1, channel: 1, createdAt: 1 });

module.exports = mongoose.model("GroupMessage", groupMessageSchema);