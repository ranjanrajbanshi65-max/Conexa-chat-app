import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * One document per (conversation, user). Mute / archive / clear are personal:
 * they never affect the other participant.
 */
const conversationSettingSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },

    muted: { type: Boolean, default: false },
    mutedUntil: { type: Date, default: null }, // null + muted=true  => muted forever

    archived: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null },

    markedUnread: { type: Boolean, default: false },

    clearedAt: { type: Date, default: null }, // messages before this are hidden for this user
    hidden: { type: Boolean, default: false }, // "delete conversation" (soft, per user)
  },
  { timestamps: true }
);

conversationSettingSchema.index({ conversation: 1, user: 1 }, { unique: true });

/** True only while the mute is actually in effect. */
export function isMuted(setting) {
  if (!setting || !setting.muted) return false;
  return !setting.mutedUntil || setting.mutedUntil > new Date();
}

export function serializeSetting(setting) {
  return {
    muted: isMuted(setting),
    mutedUntil: setting?.mutedUntil ?? null,
    archived: !!setting?.archived,
    markedUnread: !!setting?.markedUnread,
  };
}

export default mongoose.model("ConversationSetting", conversationSettingSchema);