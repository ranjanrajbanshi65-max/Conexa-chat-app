const mongoose = require('mongoose');
const { Schema } = mongoose;

// One invite = one single-use link for one friend
const groupInviteSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    group: { type: Schema.Types.ObjectId, ref: 'ChatGroup', required: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    invitee: { type: String, default: 'Anyone with the link', trim: true },
    platform: { type: String, default: 'link' },
    status: { type: String, enum: ['pending', 'accepted', 'revoked'], default: 'pending' },
    acceptedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('GroupInvite', groupInviteSchema);