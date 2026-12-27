const mongoose = require("mongoose");
const Friendship = require("../models/Friendship");

const TIME_ZONE = "Asia/Kathmandu";
const Settings = () => mongoose.models.ConexaUserSettings;

const getValues = async (userId) => (await Settings()?.findOne({ user: userId }).lean())?.values || {};

const inSchedule = (v, now = new Date()) => {
  if (!v.invisible_enable_invisible_mode_schedule) return false;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const time = `${parts.hour}:${parts.minute}`;
  const week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = v.invisible_repeat_every_day ? week : String(v.invisible_select_specific_weekdays || "").split(",");
  const start = v.invisible_custom_start_time || "22:00";
  const end = v.invisible_custom_end_time || "07:00";
  const today = days.includes(parts.weekday);
  if (start <= end) return today && time >= start && time < end;
  // Overnight, for example 22:00 to 07:00
  const yesterday = days.includes(week[(week.indexOf(parts.weekday) + 6) % 7]);
  return (today && time >= start) || (yesterday && time < end);
};

const isHidden = async (userId) => {
  const v = await getValues(userId);
  return v.privacy_show_online_status === false || v.privacy_invisible_mode === true || inSchedule(v);
};

const sendPresence = async (io, userId) => {
  try {
    io.emit("presence:update", { userId, online: !(await isHidden(userId)) });
  } catch (error) {
    console.error("presence:", error.message);
  }
};

const watchSchedules = (io, connectedUsers) =>
  setInterval(() => connectedUsers.forEach((_, userId) => sendPresence(io, userId)), 60000).unref();

// Returns a reason if this message must not be sent, otherwise null.
const blockReason = async (senderId, conversation) => {
  if (conversation.type === "group") return null;
  const other = conversation.participants.find((p) => String(p) !== String(senderId));
  if (!other) return null;
  const link = await Friendship.findOne({
    $or: [{ requester: senderId, recipient: other }, { requester: other, recipient: senderId }],
  }).lean();
  if (link?.status === "blocked") return "You cannot message this user";
  const who = (await getValues(other)).privacy_who_can_send_messages;
  if (who === "Nobody" || (who === "Friends" && link?.status !== "accepted"))
    return "This user is not accepting messages";
  return null;
};

// Removes "read by" for people who turned read receipts off.
const hideReads = async (messages, viewerId) => {
  const plain = messages.map((m) => (m.toObject ? m.toObject() : m));
  const readers = [...new Set(plain.flatMap((m) => (m.readBy || []).map(String)))]
    .filter((id) => id !== String(viewerId));
  if (!readers.length || !Settings()) return plain;
  const docs = await Settings().find({ user: { $in: readers }, "values.privacy_read_receipts": false }).lean();
  const off = new Set(docs.map((d) => String(d.user)));
  return plain.map((m) => ({ ...m, readBy: (m.readBy || []).filter((id) => !off.has(String(id))) }));
};

module.exports = { getValues, inSchedule, isHidden, sendPresence, watchSchedules, blockReason, hideReads };