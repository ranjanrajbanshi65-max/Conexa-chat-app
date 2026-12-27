const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const authMiddleware = require("../middleware/authMiddleware");
const { Session, hashToken } = require("../utils/sessions");
const rules = require("../utils/privacyRules");

const ChatState = mongoose.models.ConexaChatState || mongoose.model("ConexaChatState", new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true },
  conversation: { type: mongoose.Schema.Types.ObjectId, required: true },
  favorite: Boolean,
  archived: Boolean,
  muted: Boolean,
  folder: String,
}));

const router = express.Router();
router.use(authMiddleware);

const fail = (res, code, message) => res.status(code).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (error) { console.error("extra:", error.message); fail(res, 500, "Server error"); }
};

router.post("/chat", handle(async (req, res) => {
  const username = String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
  const other = await User.findOne({ username });
  if (!other) return fail(res, 404, "User not found");
  const conversation = await Conversation.findOne({
    type: "direct", participants: { $all: [req.user._id, other._id], $size: 2 },
  });
  if (!conversation) return fail(res, 404, "You have no chat with this user yet");

  const { action } = req.body;
  const changes = {
    favorite: { favorite: true }, archive: { archived: true }, restore: { archived: false }, mute: { muted: true },
  };
  let change = changes[action];
  if (action === "move") {
    const folder = String(req.body.folder || "").trim();
    const settings = await mongoose.model("ConexaUserSettings").findOne({ user: req.user._id }).lean();
    if (!settings?.folders?.includes(folder)) return fail(res, 404, "Create that folder first");
    change = { folder };
  }
  if (!change) return fail(res, 400, "Unknown action");
  await ChatState.updateOne({ user: req.user._id, conversation: conversation._id }, { $set: change }, { upsert: true });
  res.json({ success: true });
}));

router.get("/sessions", handle(async (req, res) => {
  const current = hashToken(req.headers.authorization.slice(7).trim());
  const rows = await Session.find({ user: req.user._id, revoked: false }).sort({ lastSeen: -1 }).limit(10).lean();
  res.json({
    success: true,
    sessions: rows.map((s) => ({ id: String(s._id).slice(-6), device: s.device, lastSeen: s.lastSeen, trusted: s.trusted, current: s.hash === current })),
  });
}));

router.post("/sessions/end", handle(async (req, res) => {
  const id = String(req.body?.id || "").trim().toLowerCase();
  const rows = await Session.find({ user: req.user._id, revoked: false }).lean();
  const match = rows.find((s) => String(s._id).slice(-6) === id);
  if (!match) return fail(res, 404, "No device with that ID");
  await Session.updateOne({ _id: match._id, user: req.user._id }, { $set: { revoked: true } });
  res.json({ success: true });
}));

router.post("/sessions/trust", handle(async (req, res) => {
  const id = String(req.body?.id || "").trim().toLowerCase();
  const rows = await Session.find({ user: req.user._id, revoked: false }).lean();
  const match = rows.find((s) => String(s._id).slice(-6) === id);
  if (!match) return fail(res, 404, "No device with that ID");
  await Session.updateOne({ _id: match._id, user: req.user._id }, { $set: { trusted: !match.trusted } });
  res.json({ success: true, trusted: !match.trusted });
}));

router.get("/schedule", handle(async (req, res) => {
  const values = await rules.getValues(req.user._id);
  res.json({ success: true, scheduled: rules.inSchedule(values), hidden: await rules.isHidden(req.user._id) });
}));

module.exports = router;