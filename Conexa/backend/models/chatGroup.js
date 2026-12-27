const mongoose = require('mongoose');
const { Schema } = mongoose;

const memberSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    avatar: { type: String, required: true },
    role: { type: String, enum: ['Admin', 'Member'], default: 'Member' },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const chatGroupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: 'Secure collaborative circle', maxlength: 200 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    maxMembers: { type: Number, default: 6 },
    secure: { type: Boolean, default: true },
    members: [memberSchema]
  },
  { timestamps: true }
);

chatGroupSchema.index({ 'members.user': 1 });

module.exports = mongoose.model('ChatGroup', chatGroupSchema);