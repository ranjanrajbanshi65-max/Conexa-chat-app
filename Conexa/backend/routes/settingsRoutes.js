// File: backend/routes/settingsRoutes.js
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");

const UserSettings = mongoose.models.ConexaUserSettings || mongoose.model("ConexaUserSettings", new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    values: { type: mongoose.Schema.Types.Mixed, default: {} },
    folders: { type: [String], default: [] },
    pin: { salt: String, hash: String, fails: Number, lockedUntil: Date },
  },
  { timestamps: true, minimize: false }
));

const KEY = /^(appearance|privacy|invisible|discover|security|accessibility|chat|notifications|account|groups|media|advanced)_[a-z0-9_]{1,60}$/;
const Feedback = mongoose.models.ConexaFeedback || mongoose.model("ConexaFeedback", new mongoose.Schema(
  { user: mongoose.Schema.Types.ObjectId, kind: String, message: String },
  { timestamps: true }
));

const hashPin = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString("hex");
const text = (v, max) => (typeof v === "string" && v.trim().length <= max ? v.trim() : "");
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { console.error("settings:", err); res.status(500).json({ message: "Server error" }); }
};
const fail = (res, code, message) => res.status(code).json({ success: false, message });
const isValid = (v) => typeof v === "boolean" || (typeof v === "string" && v.length <= 200);

const router = express.Router();
router.use(authMiddleware);
const userId = (req) => req.user?._id || req.user?.id || req.user?.userId || req.user?.sub;
router.use((req, res, next) => (userId(req) ? next() : fail(res, 401, "No user id in login token")));
const load = (req) => UserSettings.findOne({ user: userId(req) }).lean();
const save = (req, $set) => UserSettings.updateOne({ user: userId(req) }, { $set }, { upsert: true });

router.get("/", handle(async (req, res) => {
  res.json({ success: true, values: (await load(req))?.values || {} });
}));

router.patch("/", handle(async (req, res) => {
  const entries = Object.entries(req.body?.changes || {});
  if (!entries.length || entries.length > 200 || !entries.every(([k, v]) => KEY.test(k) && isValid(v)))
    return fail(res, 400, "Invalid settings");
  await save(req, Object.fromEntries(entries.map(([k, v]) => [`values.${k}`, v])));
  res.json({ success: true });
}));

router.delete("/", handle(async (req, res) => {
  await save(req, { values: {} });
  res.json({ success: true });
}));

router.post("/pin", handle(async (req, res) => {
  const { current, pin } = req.body || {};
  if (!/^\d{4,8}$/.test(pin || "")) return fail(res, 400, "PIN must be 4 to 8 digits");
  const old = (await load(req))?.pin;
  if (old?.hash) {
    if (old.lockedUntil > new Date()) return fail(res, 429, "Too many tries. Wait 15 minutes.");
    if (hashPin(String(current || ""), old.salt) !== old.hash) {
      const fails = (old.fails || 0) + 1;
      await save(req, {
        "pin.fails": fails % 5,
        "pin.lockedUntil": fails >= 5 ? new Date(Date.now() + 15 * 60000) : null,
      });
      return fail(res, 403, "Current PIN is wrong");
    }
  }
  const salt = crypto.randomBytes(16).toString("hex");
  await save(req, { pin: { salt, hash: hashPin(pin, salt), fails: 0, lockedUntil: null } });
  res.json({ success: true });
}));

router.post("/folders", handle(async (req, res) => {
  const name = text(req.body?.name, 40);
  if (!name) return fail(res, 400, "Enter a folder name (up to 40 characters)");
  const folders = (await load(req))?.folders || [];
  const from = text(req.body?.from, 40);
  if (folders.includes(name)) return fail(res, 400, "That folder already exists");
  if (from && !folders.includes(from)) return fail(res, 404, "Old folder not found");
  if (!from && folders.length >= 50) return fail(res, 400, "Folder limit reached");
  await save(req, { folders: from ? folders.map((f) => (f === from ? name : f)) : [...folders, name] });
  res.json({ success: true });
}));

router.post("/feedback", handle(async (req, res) => {
  const message = text(req.body?.message, 2000);
  if (!message) return fail(res, 400, "Write a message (up to 2000 characters)");
  await Feedback.create({ user: userId(req), kind: req.body.kind === "problem" ? "problem" : "feedback", message });
  res.json({ success: true });
}));

router.get("/export", handle(async (req, res) => {
  const doc = await load(req);
  res.json({ values: doc?.values || {}, folders: doc?.folders || [] });
}));

router.get("/pin", handle(async (req, res) => {
  res.json({ success: true, hasPin: Boolean((await load(req))?.pin?.hash) });
}));

router.post("/pin/verify", handle(async (req, res) => {
  const old = (await load(req))?.pin;
    if (hashPin(String(req.body?.pin || ""), old.salt) !== old.hash) {
    const fails = (old.fails || 0) + 1;

    await save(req, {
      "pin.fails": fails % 5,
      "pin.lockedUntil": fails >= 5
        ? new Date(Date.now() + 15 * 60000)
        : null,
    });

    return fail(res, 403, "Wrong PIN");
  }

  await save(req, { "pin.fails": 0 });
  res.json({ success: true });
}));

module.exports = router;