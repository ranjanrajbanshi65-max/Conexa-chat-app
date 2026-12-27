const express = require("express");
const mongoose = require("mongoose");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { ConversationSetting, serializeSetting } = require("../models/ConversationSetting");

// Auth: works whether authMiddleware.js exports the function directly or as { protect }
const authModule = require("../middleware/authMiddleware");
const protect =
  typeof authModule === "function"
    ? authModule
    : authModule.protect || authModule.authMiddleware || authModule.authenticate;

if (typeof protect !== "function") {
  throw new Error("conversationDetails: no auth function found in middleware/authMiddleware.js");
}

const router = express.Router();
router.use(protect);

const PAGE_SIZE = 30;
const MAX_PINS = 20;
const MEDIA_KINDS = ["image", "video"];
const FILE_KINDS = ["file", "audio"];

const oid = (id) => new mongoose.Types.ObjectId(id);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const userId = (req) => String(req.user._id || req.user.id);

/* ---------- membership guard: runs for every :id route ---------- */
router.param("id", async (req, res, next, id) => {
  try {
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid conversation id" });
    }

    const conversation = await Conversation.findById(id);
    const members = conversation?.participants || conversation?.members || [];
    const isMember = members.some((p) => String(p._id || p) === userId(req));
    if (!isMember) return res.status(404).json({ message: "Conversation not found" });

    req.conversation = conversation;
    req.setting = await ConversationSetting.findOne({ conversation: id, user: userId(req) });
    next();
  } catch (err) {
    next(err);
  }
});

/** Base filter: this conversation, not deleted, and after the user's "clear chat" time. */
function visible(req) {
  const filter = { conversation: oid(req.params.id), isDeleted: { $ne: true } };
  if (req.setting?.clearedAt) filter.createdAt = { $gt: req.setting.clearedAt };
  return filter;
}

const pageOf = (req) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || PAGE_SIZE, 100);
  return { page, limit, skip: (page - 1) * limit };
};

const respond = (rows, { page, limit }) => ({
  items: rows.slice(0, limit),
  hasMore: rows.length > limit,
  page,
});

const attachmentCount = async (base, kinds) => {
  const [row] = await Message.aggregate([
    { $match: base },
    { $unwind: "$attachments" },
    { $match: { "attachments.kind": { $in: kinds } } },
    { $count: "n" },
  ]);
  return row?.n ?? 0;
};

const listAttachments = (base, kinds, { skip, limit }) =>
  Message.aggregate([
    { $match: base },
    { $unwind: "$attachments" },
    { $match: { "attachments.kind": { $in: kinds } } },
    { $sort: { _id: -1 } },
    { $skip: skip },
    { $limit: limit + 1 },
    { $project: { _id: 0, messageId: "$_id", sender: 1, createdAt: 1, attachment: "$attachments" } },
  ]);

/** Optional: push the new settings to the user's other tabs (needs socket.io). */
function emitSettings(req, payload) {
  const io = req.app.get("io");
  io?.to(`user:${userId(req)}`).emit("conversation:settings", {
    conversationId: req.params.id,
    ...payload,
  });
}

/* ================= Summary: counts + this user's settings ================= */
router.get("/:id/details", async (req, res, next) => {
  try {
    const base = visible(req);
    const [media, files, links, pinned] = await Promise.all([
      attachmentCount(base, MEDIA_KINDS),
      attachmentCount(base, FILE_KINDS),
      Message.countDocuments({ ...base, "links.0": { $exists: true } }),
      Message.countDocuments({ ...base, "pinned.isPinned": true }),
    ]);
    res.json({ counts: { media, files, links, pinned }, settings: serializeSetting(req.setting) });
  } catch (err) {
    next(err);
  }
});

/* ================= Media / Files / Links ================= */
router.get("/:id/media", async (req, res, next) => {
  try {
    const p = pageOf(req);
    res.json(respond(await listAttachments(visible(req), MEDIA_KINDS, p), p));
  } catch (err) {
    next(err);
  }
});

router.get("/:id/files", async (req, res, next) => {
  try {
    const p = pageOf(req);
    res.json(respond(await listAttachments(visible(req), FILE_KINDS, p), p));
  } catch (err) {
    next(err);
  }
});

router.get("/:id/links", async (req, res, next) => {
  try {
    const p = pageOf(req);
    const rows = await Message.find({ ...visible(req), "links.0": { $exists: true } })
      .sort({ _id: -1 })
      .skip(p.skip)
      .limit(p.limit + 1)
      .select("links sender createdAt");
    const flat = rows.flatMap((m) =>
      m.links.map((url) => ({ messageId: m._id, url, sender: m.sender, createdAt: m.createdAt }))
    );
    res.json({ items: flat, hasMore: rows.length > p.limit, page: p.page });
  } catch (err) {
    next(err);
  }
});

/* ================= Search inside this conversation ================= */
router.get("/:id/search", async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) return res.json({ items: [], hasMore: false, page: 1 });

    const p = pageOf(req);
    const rows = await Message.find({
      ...visible(req),
      text: { $regex: escapeRegex(q), $options: "i" }, // change "text" if your field has another name
    })
      .sort({ _id: -1 })
      .skip(p.skip)
      .limit(p.limit + 1)
      .select("text sender createdAt")
      .populate("sender", "name username avatar");
    res.json(respond(rows, p));
  } catch (err) {
    next(err);
  }
});

/* ================= Pinned messages ================= */
router.get("/:id/pinned", async (req, res, next) => {
  try {
    const items = await Message.find({ ...visible(req), "pinned.isPinned": true })
      .sort({ "pinned.at": -1 })
      .limit(MAX_PINS)
      .select("text attachments sender createdAt pinned")
      .populate("sender", "name username avatar");
    res.json({ items, hasMore: false, page: 1 });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/messages/:messageId/pin", async (req, res, next) => {
  try {
    const alreadyPinned = await Message.countDocuments({
      conversation: req.params.id,
      "pinned.isPinned": true,
    });
    if (alreadyPinned >= MAX_PINS) {
      return res
        .status(400)
        .json({ message: `You can pin up to ${MAX_PINS} messages. Unpin one first.` });
    }

    const message = await Message.findOneAndUpdate(
      { _id: req.params.messageId, conversation: req.params.id, isDeleted: { $ne: true } },
      { $set: { pinned: { isPinned: true, by: userId(req), at: new Date() } } },
      { new: true }
    );
    if (!message) return res.status(404).json({ message: "Message not found" });

    req.app.get("io")?.to(`conversation:${req.params.id}`).emit("message:pinned", { message });
    res.json({ message });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id/messages/:messageId/pin", async (req, res, next) => {
  try {
    const message = await Message.findOneAndUpdate(
      { _id: req.params.messageId, conversation: req.params.id },
      { $set: { pinned: { isPinned: false, by: null, at: null } } },
      { new: true }
    );
    if (!message) return res.status(404).json({ message: "Message not found" });

    req.app
      .get("io")
      ?.to(`conversation:${req.params.id}`)
      .emit("message:unpinned", { messageId: message._id });
    res.json({ message });
  } catch (err) {
    next(err);
  }
});

/* ================= Mute / Archive ================= */
const MUTE_DURATIONS = { "1h": 3600e3, "8h": 8 * 3600e3, "1w": 7 * 24 * 3600e3, forever: null };

async function upsertSetting(req, update) {
  return ConversationSetting.findOneAndUpdate(
    { conversation: req.params.id, user: userId(req) },
    { $set: update },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

router.patch("/:id/settings", async (req, res, next) => {
  try {
    const { muted, duration, archived } = req.body;
    const update = {};

    if (typeof muted === "boolean") {
      if (muted) {
        if (!(duration in MUTE_DURATIONS)) {
          return res.status(400).json({ message: "duration must be one of 1h, 8h, 1w, forever" });
        }
        const ms = MUTE_DURATIONS[duration];
        update.muted = true;
        update.mutedUntil = ms ? new Date(Date.now() + ms) : null;
      } else {
        update.muted = false;
        update.mutedUntil = null;
      }
    }

    if (typeof archived === "boolean") {
      update.archived = archived;
      update.archivedAt = archived ? new Date() : null;
    }

    if (!Object.keys(update).length) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const setting = await upsertSetting(req, update);
    const settings = serializeSetting(setting);
    emitSettings(req, { settings });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

/* ================= Three-dots menu actions ================= */
router.post("/:id/mark-unread", async (req, res, next) => {
  try {
    const setting = await upsertSetting(req, { markedUnread: true });
    const settings = serializeSetting(setting);
    emitSettings(req, { settings });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/clear", async (req, res, next) => {
  try {
    await upsertSetting(req, { clearedAt: new Date() });
    emitSettings(req, { cleared: true });
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/delete", async (req, res, next) => {
  try {
    await upsertSetting(req, { hidden: true, clearedAt: new Date(), archived: false });
    emitSettings(req, { deleted: true });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;