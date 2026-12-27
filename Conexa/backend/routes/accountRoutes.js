const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
// The same password helper your login uses.
const { hashPassword, comparePassword } = require("../utils/password");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authMiddleware);

const fail = (res, code, message) => res.status(code).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err.code === 11000) return fail(res, 409, "That email is already used");
    if (err.name === "ValidationError") return fail(res, 400, Object.values(err.errors)[0].message);
    console.error("account:", err.message);
    fail(res, 500, "Server error");
  }
};
const update = (req, $set) => User.updateOne({ _id: req.user._id }, { $set }, { runValidators: true });

// Checks the current password. Wrong tries are limited.
const tries = new Map();
const needPassword = async (req, res, next) => {
  try {
    const id = String(req.user._id);
    const t = tries.get(id);
    if (t && t.count >= 5 && Date.now() < t.until) return fail(res, 429, "Too many tries. Wait 15 minutes.");
    const user = await User.findById(id).select("+password");
    if (!user.password) return fail(res, 400, "This account signs in with Google or Facebook and has no password");
    if (!(await comparePassword(String(req.body?.password || ""), user.password))) {
      const count = t && Date.now() < t.until ? t.count + 1 : 1;
      tries.set(id, { count, until: Date.now() + 15 * 60000 });
      return fail(res, 403, "Current password is wrong");
    }
    tries.delete(id);
    next();
  } catch (err) {
    console.error("account:", err.message);
    fail(res, 500, "Server error");
  }
};

router.post("/password", needPassword, handle(async (req, res) => {
  const next = String(req.body.newPassword || "");
  if (next.length < 8 || next.length > 72) return fail(res, 400, "New password must be 8 to 72 characters");
  // passwordChangedAt also ends all older logins.
  await update(req, { password: await hashPassword(next), passwordChangedAt: new Date() });
  res.json({ success: true });
}));

router.post("/email", needPassword, handle(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, "Enter a valid email");
  await update(req, { email, emailVerified: false });
  res.json({ success: true });
}));

router.post("/phone", handle(async (req, res) => {
  const phone = String(req.body?.phone || "").trim();
  if (!/^\+?[0-9 -]{7,20}$/.test(phone)) return fail(res, 400, "Enter a valid phone number");
  await update(req, { phone });
  res.json({ success: true });
}));

router.post("/logout-all", handle(async (req, res) => {
  await update(req, { passwordChangedAt: new Date() });
  res.json({ success: true });
}));

const close = (deleted) => [needPassword, handle(async (req, res) => {
  const word = deleted ? "DELETE" : "DEACTIVATE";
  if (req.body.confirm !== word) return fail(res, 400, `Type ${word} to confirm`);
  await update(req, { status: "inactive", online: false, ...(deleted && { deletedAt: new Date() }) });
  res.json({ success: true });
})];
router.post("/deactivate", close(false));
router.post("/delete", close(true));

router.get("/", handle(async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, user: user.toSafeObject() });
}));

router.post("/avatar", handle(async (req, res) => {
  const avatar = String(req.body?.avatar || "").trim();
  if (!/^https:\/\/\S+$/.test(avatar) || avatar.length > 500) return fail(res, 400, "Enter an https:// image link");
  await update(req, { avatar });
  res.json({ success: true });
}));

router.post("/profile-privacy", handle(async (req, res) => {
  const $set = {};
  for (const key of ["profileVisibility", "lastSeenVisibility", "onlineStatusVisibility"]) {
    const value = String(req.body?.[key] || "").trim().toLowerCase();
    if (value) $set[`privacy.${key}`] = value;
  }
  if (!Object.keys($set).length) return fail(res, 400, "Fill at least one box");
  await update(req, $set);
  res.json({ success: true });
}));

router.post("/report", handle(async (req, res) => {
  const username = String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
  const reason = String(req.body?.reason || "").trim();
  if (!username || !reason || reason.length > 1000) return fail(res, 400, "Enter a username and a short reason");
  const target = await User.findOne({ username });
  if (!target) return fail(res, 404, "User not found");
  if (String(target._id) === String(req.user._id)) return fail(res, 400, "You cannot report yourself");
  await mongoose.model("ConexaFeedback").create({
    user: req.user._id, kind: "user-report", message: `Reported ${target._id} (@${username}): ${reason}`,
  });
  res.json({ success: true });
}));

// ----- Forgot PIN: password + email code -----
const codes = new Map(); // kept in memory for 10 minutes
const hash = (value, salt) => crypto.scryptSync(value, salt, 32).toString("hex");
const digits = (v) => String(v || "").replace(/\D/g, "").slice(-10);

const sendCode = async (to, code) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) throw new Error("Email is not set up in .env");
  const transport = require("nodemailer").createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transport.sendMail({
    from: SMTP_USER, to, subject: "Your Conexa PIN reset code",
    text: `Your code is ${code}. It works for 10 minutes. If you did not ask for it, change your password.`,
  });
};

const sendSms = async (to, code) => {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM } = process.env;
  if (!TWILIO_SID || !TWILIO_TOKEN || !TWILIO_FROM) throw new Error("SMS is not set up in .env");
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString("base64") },
    body: new URLSearchParams({ To: to, From: TWILIO_FROM, Body: `Your Conexa PIN reset code is ${code}` }),
  });
  if (!res.ok) throw new Error(`SMS provider error ${res.status}`);
};

router.post("/pin-code", needPassword, handle(async (req, res) => {
  const id = String(req.user._id);
  const email = String(req.body.email || "").trim().toLowerCase();
  if (email !== req.user.email || (req.user.phone && digits(req.body.phone) !== digits(req.user.phone)))
    return fail(res, 400, "Email or phone number does not match your account");
  if (codes.get(id)?.sentAt > Date.now() - 60000) return fail(res, 429, "Wait 1 minute before asking again");
  const sms = req.body.channel === "sms";
  if (sms && !req.user.phone) return fail(res, 400, "Your account has no phone number. Use email.");
  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString("hex");
  try {
    // Always send to the contact saved on the account, never to what was typed.
    if (sms) await sendSms(req.user.phone.replace(/[^+\d]/g, ""), code);
    else await sendCode(req.user.email, code);
  } catch (err) {
    console.error("send code:", err.message);
    return fail(res, 503, "Could not send the code. Check the server settings");
  }
  codes.set(id, { salt, hash: hash(code, salt), tries: 0, sentAt: Date.now() });
  res.json({ success: true });
}));

router.post("/pin-reset", handle(async (req, res) => {
  const id = String(req.user._id);
  const saved = codes.get(id);
  const pin = String(req.body?.pin || "");
  if (!saved || Date.now() - saved.sentAt > 10 * 60000 || saved.tries >= 5)
    return fail(res, 400, "The code has expired. Ask for a new one.");
  if (!/^\d{4,8}$/.test(pin)) return fail(res, 400, "PIN must be 4 to 8 digits");
  if (hash(String(req.body.code || "").trim(), saved.salt) !== saved.hash) {
    saved.tries += 1;
    return fail(res, 403, "Wrong code");
  }
  codes.delete(id);
  const salt = crypto.randomBytes(16).toString("hex");
  await mongoose.model("ConexaUserSettings").updateOne(
    { user: req.user._id },
    { $set: { pin: { salt, hash: hash(pin, salt), fails: 0, lockedUntil: null } } },
    { upsert: true }
  );
  res.json({ success: true });
}));

module.exports = router;