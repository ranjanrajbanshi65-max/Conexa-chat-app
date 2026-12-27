const mongoose = require("mongoose");

const userSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  profile: {
    name: { type: String, default: "" },
    username: { type: String, default: "" },
    bio: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    avatar: { type: String, default: "" },
    verified: { type: Boolean, default: false }
  },
  appearance: {
    theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
    accentColor: { type: String, default: "indigo" },
    layout: { type: String, enum: ["compact", "comfortable"], default: "comfortable" },
    fontSize: { type: String, enum: ["small", "medium", "large"], default: "medium" },
    bubbleStyle: { type: String, enum: ["rounded", "sharp"], default: "rounded" },
    reduceAnimations: { type: Boolean, default: false }
  },
  notifications: {
    directMessages: { type: Boolean, default: true },
    mentions: { type: Boolean, default: true },
    friendRequests: { type: Boolean, default: true },
    groupInvites: { type: Boolean, default: true },
    calls: { type: Boolean, default: true },
    conexaAI: { type: Boolean, default: true },
    soundEnabled: { type: Boolean, default: true },
    quietHoursEnabled: { type: Boolean, default: false },
    quietHoursStart: { type: String, default: "22:00" },
    quietHoursEnd: { type: String, default: "07:00" },
    doNotDisturb: { type: Boolean, default: false }
  },
  privacy: {
    friendRequestsFrom: { type: String, enum: ["everyone", "friends_of_friends", "none"], default: "everyone" },
    messagesFrom: { type: String, enum: ["everyone", "friends"], default: "everyone" },
    callsFrom: { type: String, enum: ["everyone", "friends"], default: "everyone" },
    groupInvitesFrom: { type: String, enum: ["everyone", "friends"], default: "everyone" },
    onlineStatus: { type: Boolean, default: true },
    readReceipts: { type: Boolean, default: true },
    typingIndicators: { type: Boolean, default: true }
  },
  security: {
    mfaEnabled: { type: Boolean, default: false },
    activeSessions: [{ deviceId: String, ip: String, lastActive: Date, browser: String }],
    securityAlerts: { type: Boolean, default: true }
  },
  chatMedia: {
    enterToSend: { type: Boolean, default: true },
    linkPreviews: { type: Boolean, default: true },
    imageQuality: { type: String, enum: ["standard", "hd"], default: "hd" },
    autoplayGifs: { type: Boolean, default: true },
    chatWallpaper: { type: String, default: "default" }
  },
  voiceVideo: {
    selectedMic: { type: String, default: "Default Microphone" },
    selectedSpeaker: { type: String, default: "Default Speaker" },
    selectedCamera: { type: String, default: "Default Camera" },
    noiseSuppression: { type: Boolean, default: true },
    echoCancellation: { type: Boolean, default: true }
  },
  dataAccessibility: {
    language: { type: String, default: "en" },
    highContrast: { type: Boolean, default: false },
    screenReader: { type: Boolean, default: true }
  },
  conexaAI: {
    responseStyle: { type: String, enum: ["concise", "detailed", "creative"], default: "concise" },
    memoryRetention: { type: Boolean, default: true }
  }
}, { timestamps: true });

module.exports = mongoose.model("UserSettings", userSettingsSchema);