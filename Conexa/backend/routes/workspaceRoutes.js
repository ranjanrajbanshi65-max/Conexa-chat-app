// Backend for the workspace. Save in backend/routes and connect it like your other routes:
//   app.use("/api/workspace", require("./routes/workspaceRoutes"));
const express = require("express");
const mongoose = require("mongoose");
const { auth, Team, fail, wrap, teamFor } = require("./workspaceShared");

const TYPES = ["note", "code", "board", "doc"];
const SNAPSHOT_EVERY = 5 * 60 * 1000; // one version per 5 minutes per author
const KEEP = 30;
const MAX = 60000; // characters; stays under the default express.json() limit for normal text

const WorkDoc = mongoose.model("WorkDoc", new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: TYPES, required: true },
  title: { type: String, default: "Untitled", maxlength: 120 },
  content: { type: String, default: "", maxlength: MAX },
  shares: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, username: String, canEdit: Boolean }],
  version: { type: Number, default: 0 },
  team: { type: mongoose.Schema.Types.ObjectId, ref: "WorkTeam", default: null, index: true },
  folder: { type: mongoose.Schema.Types.ObjectId, default: null },
}, { timestamps: true }));

const router = express.Router();
router.use(auth);

const Version = mongoose.model("WorkVersion", new mongoose.Schema({
  doc: { type: mongoose.Schema.Types.ObjectId, ref: "WorkDoc", index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  username: String, title: String, content: String,
}, { timestamps: true }));

const Comment = mongoose.model("WorkComment", new mongoose.Schema({
  doc: { type: mongoose.Schema.Types.ObjectId, ref: "WorkDoc", index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  username: String, text: { type: String, maxlength: 1000 },
}, { timestamps: true }));

const usernameOf = async (id) => (await mongoose.model("User").findById(id).select("username"))?.username || "user";

// keeps the text as it was before this change
const snapshot = async (doc, userId, force) => {
  if (!doc.content) return;
  const last = await Version.findOne({ doc: doc._id, user: userId }).sort({ createdAt: -1 });
  if (!force && last && Date.now() - last.createdAt < SNAPSHOT_EVERY) return;
  await Version.create({ doc: doc._id, user: userId, username: await usernameOf(userId), title: doc.title, content: doc.content });
  const old = await Version.find({ doc: doc._id }).sort({ createdAt: -1 }).skip(KEEP).select("_id");
  if (old.length) await Version.deleteMany({ _id: { $in: old.map((v) => v._id) } });
};

const EDITORS = ["owner", "admin", "editor"];

// role is the user's role in the document's team (personal documents have none)
const view = (doc, userId, role) => {
  const creator = String(doc.owner) === userId;
  const share = doc.shares.find((s) => String(s.user) === userId);
  const team = doc.team ? String(doc.team) : null;
  const canEdit = team ? EDITORS.includes(role) : creator || !!share?.canEdit;
  return {
    id: doc._id, type: doc.type, title: doc.title, content: doc.content, version: doc.version,
    updatedAt: doc.updatedAt, team, folder: doc.folder ? String(doc.folder) : null, canEdit,
    owner: !team && creator,
    canDelete: team ? ["owner", "admin"].includes(role) || (creator && canEdit) : creator,
    shares: !team && creator ? doc.shares.map((s) => ({ user: s.user, username: s.username, canEdit: s.canEdit })) : [],
  };
};

// returns { doc, role } only when this user may open the document
const find = async (req, userId) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const doc = await WorkDoc.findById(req.params.id);
  if (!doc) return null;
  if (doc.team) {
    const found = await teamFor(doc.team, userId);
    return found && { doc, role: found.role };
  }
  const allowed = String(doc.owner) === userId || doc.shares.some((s) => String(s.user) === userId);
  return allowed ? { doc } : null;
};

router.get("/", wrap(async (req, res, userId) => {
  const teams = await Team.find({ members: { $elemMatch: { user: userId, status: "active" } } });
  const roles = Object.fromEntries(teams.map((t) => [String(t._id), t.members.find((m) => String(m.user) === userId).role]));
  const docs = await WorkDoc.find({ $or: [
    { team: null, owner: userId },
    { team: null, "shares.user": userId },
    { team: { $in: teams.map((t) => t._id) } },
  ] }).select("-content").sort({ updatedAt: -1 }).limit(500);
  res.json({ docs: docs.map((d) => view(d, userId, roles[String(d.team)])) });
}));

router.post("/", wrap(async (req, res, userId) => {
  const { type, team, folder } = req.body;
  if (!TYPES.includes(type)) return fail(res, 400, "Unknown type");
  let role;
  if (team) {
    const found = await teamFor(team, userId);
    if (!found || !EDITORS.includes(found.role)) return fail(res, 403, "You cannot create documents in this team");
    if (folder && !found.team.folders.some((f) => String(f._id) === folder)) return fail(res, 400, "Folder not found");
    role = found.role;
  }
  const doc = await WorkDoc.create({ owner: userId, type, team: team || null, folder: (team && folder) || null });
  res.status(201).json({ doc: view(doc, userId, role) });
}));

router.get("/:id", wrap(async (req, res, userId) => {
  const found = await find(req, userId);
  if (!found) return fail(res, 404, "Document not found");
  res.json({ doc: view(found.doc, userId, found.role) });
}));

router.patch("/:id", wrap(async (req, res, userId) => {
  const found = await find(req, userId);
  if (!found) return fail(res, 404, "Document not found");
  if (!view(found.doc, userId, found.role).canEdit) return fail(res, 403, "You can only view this document");
  const { title, content, version } = req.body;
  const set = {};
  if (typeof title === "string") set.title = title.slice(0, 120);
  if (typeof content === "string") {
    if (content.length > MAX) return fail(res, 400, "Document is too long");
    set.content = content;
  }
  const before = { _id: found.doc._id, title: found.doc.title, content: found.doc.content };
  const current = found.doc.version === Number(version);
  if (current && set.content !== undefined && set.content !== before.content)
    await snapshot(before, userId, !!req.body.snapshot);
  // saves only if nobody else saved in between
  const saved = await WorkDoc.findOneAndUpdate(
    { _id: found.doc._id, version: Number(version) }, { $set: set, $inc: { version: 1 } }, { new: true });
  if (!saved) return fail(res, 409, "Someone else changed this document");
  res.json({ doc: view(saved, userId, found.role) });
}));

router.put("/:id/folder", wrap(async (req, res, userId) => {
  const found = await find(req, userId);
  if (!found?.doc.team || !EDITORS.includes(found.role)) return fail(res, 403, "You cannot move this document");
  const { team } = await teamFor(found.doc.team, userId);
  const folder = req.body.folder || null;
  if (folder && !team.folders.some((f) => String(f._id) === folder)) return fail(res, 400, "Folder not found");
  await WorkDoc.updateOne({ _id: found.doc._id }, { $set: { folder } });
  res.json({ ok: true });
}));

router.delete("/:id", wrap(async (req, res, userId) => {
  const found = await find(req, userId);
  if (!found) return fail(res, 404, "Document not found");
  if (!view(found.doc, userId, found.role).canDelete) return fail(res, 403, "You cannot delete this document");
  await found.doc.deleteOne();
  await Version.deleteMany({ doc: found.doc._id });
  await Comment.deleteMany({ doc: found.doc._id });
  res.json({ ok: true });
}));

// direct sharing is for personal documents; team documents follow team roles
const personal = async (req, userId) => {
  const found = await find(req, userId);
  return found && !found.doc.team && String(found.doc.owner) === userId ? found.doc : null;
};

router.post("/:id/share", wrap(async (req, res, userId) => {
  const doc = await personal(req, userId);
  if (!doc) return fail(res, 403, "Only the owner can share this document");
  const username = String(req.body.username || "").trim().replace(/^@/, "").toLowerCase();
  const user = username && await mongoose.model("User").findOne({ username }).select("_id username");
  if (!user) return fail(res, 404, "No user with that username");
  if (String(user._id) === userId) return fail(res, 400, "You already own this document");
  doc.shares = doc.shares.filter((s) => String(s.user) !== String(user._id));
  doc.shares.push({ user: user._id, username: user.username, canEdit: !!req.body.canEdit });
  await doc.save();
  res.json({ doc: view(doc, userId) });
}));

router.delete("/:id/share/:userId", wrap(async (req, res, userId) => {
  const doc = await personal(req, userId);
  if (!doc) return fail(res, 403, "Only the owner can do this");
  doc.shares = doc.shares.filter((s) => String(s.user) !== req.params.userId);
  await doc.save();
  res.json({ doc: view(doc, userId) });
}));

// version history and comments: anyone who can open the document can read them
const withDoc = (fn) => wrap(async (req, res, userId) => {
  const found = await find(req, userId);
  if (!found) return fail(res, 404, "Document not found");
  return fn(req, res, userId, found);
});

router.get("/:id/versions", withDoc(async (req, res, userId, { doc }) => {
  const list = await Version.find({ doc: doc._id }).sort({ createdAt: -1 }).limit(KEEP).select("username createdAt");
  res.json({ items: list.map((v) => ({ id: v._id, username: v.username, at: v.createdAt })) });
}));

router.get("/:id/versions/:versionId", withDoc(async (req, res, userId, { doc }) => {
  const v = mongoose.isValidObjectId(req.params.versionId) &&
    await Version.findOne({ _id: req.params.versionId, doc: doc._id });
  if (!v) return fail(res, 404, "Version not found");
  res.json({ item: { id: v._id, title: v.title, content: v.content } });
}));

router.get("/:id/comments", withDoc(async (req, res, userId, { doc, role }) => {
  const manager = view(doc, userId, role).canDelete;
  const list = await Comment.find({ doc: doc._id }).sort({ createdAt: 1 }).limit(200);
  res.json({ items: list.map((c) => ({
    id: c._id, username: c.username, text: c.text, at: c.createdAt, canDelete: manager || String(c.user) === userId,
  })) });
}));

router.post("/:id/comments", withDoc(async (req, res, userId, { doc }) => {
  const text = String(req.body.text || "").trim().slice(0, 1000);
  if (!text) return fail(res, 400, "Comment is empty");
  await Comment.create({ doc: doc._id, user: userId, username: await usernameOf(userId), text });
  res.status(201).json({ ok: true });
}));

router.delete("/:id/comments/:commentId", withDoc(async (req, res, userId, { doc, role }) => {
  const c = mongoose.isValidObjectId(req.params.commentId) &&
    await Comment.findOne({ _id: req.params.commentId, doc: doc._id });
  if (!c) return fail(res, 404, "Comment not found");
  if (String(c.user) !== userId && !view(doc, userId, role).canDelete) return fail(res, 403, "You cannot delete this comment");
  await c.deleteOne();
  res.json({ ok: true });
}));

module.exports = router;