const mongoose = require("mongoose");
const { Schema } = mongoose;

const groupInvitationSchema = new Schema(
  {
    group: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    inviter: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    inviteeEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    inviteeUser: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    source: {
      type: String,
      default: "conexa",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "revoked", "expired"],
      default: "pending",
      index: true,
    },
    acceptedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

groupInvitationSchema.index({ group: 1, status: 1 });

module.exports =
  mongoose.models.GroupInvitation ||
  mongoose.model("GroupInvitation", groupInvitationSchema);
