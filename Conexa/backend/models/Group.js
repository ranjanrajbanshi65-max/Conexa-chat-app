const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: [
        "owner",
        "admin",
        "moderator",
        "member",
        "guest",
      ],
      default: "member",
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },

    muted: {
      type: Boolean,
      default: false,
    },

    banned: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const channelSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },

  type: {
    type: String,
    enum: [
      "text",
      "announcement",
      "meeting",
    ],
    default: "text",
  },

  description: {
    type: String,
    maxlength: 500,
    default: "",
  },

  isPrivate: {
    type: Boolean,
    default: false,
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
});

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    category: {
      type: String,
      enum: [
        "personal",
        "business",
        "community",
        "education",
        "development",
        "gaming",
        "other",
      ],
      default: "personal",
    },

    privacy: {
      type: String,
      enum: [
        "private",
        "invite_only",
        "discoverable",
      ],
      default: "private",
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    maxMembers: {
      type: Number,
      min: 2,
      max: 6,
      default: 6,
    },

    members: {
      type: [memberSchema],
      default: [],
    },

    channels: {
      type: [channelSchema],
      default: [],
    },

    avatar: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

groupSchema.index({
  "members.user": 1,
});

groupSchema.index({
  category: 1,
  privacy: 1,
});

groupSchema.methods.hasMember = function (userId) {
  return this.members.some(
    (member) =>
      member.user.toString() ===
      userId.toString() &&
      !member.banned
  );
};

groupSchema.methods.getMember = function (userId) {
  return this.members.find(
    (member) =>
      member.user.toString() ===
      userId.toString()
  );
};

module.exports = mongoose.model(
  "Group",
  groupSchema
);