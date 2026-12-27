const mongoose = require("mongoose");

const readBySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    readAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  }
);

const groupMessageSchema =
  new mongoose.Schema(
    {
      group: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
        required: true,
        index: true,
      },

      channel: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
      },

      sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },

      type: {
        type: String,
        enum: [
          "text",
          "image",
          "video",
          "audio",
          "file",
          "system",
        ],
        default: "text",
      },

      content: {
        type: String,
        maxlength: 5000,
        default: "",
      },

      mediaUrl: {
        type: String,
        default: "",
      },

      fileName: {
        type: String,
        default: "",
      },

      replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "GroupMessage",
        default: null,
      },

      edited: {
        type: Boolean,
        default: false,
      },

      pinned: {
        type: Boolean,
        default: false,
      },

      deleted: {
        type: Boolean,
        default: false,
      },

      readBy: {
        type: [readBySchema],
        default: [],
      },
    },
    {
      timestamps: true,
    }
  );

groupMessageSchema.index({
  group: 1,
  createdAt: 1,
});

groupMessageSchema.index({
  group: 1,
  channel: 1,
  createdAt: 1,
});

module.exports = mongoose.model(
  "GroupMessage",
  groupMessageSchema
);