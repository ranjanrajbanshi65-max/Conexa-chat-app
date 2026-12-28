// Teams, invitations, roles and folders. Save in backend/routes and connect it:
//   app.use("/api/teams", require("./routes/teamRoutes"));
const express = require("express");
const mongoose = require("mongoose");
const { auth, Team, fail, wrap, teamFor } = require("./workspaceShared");

const router = express.Router();
router.use(auth);

const clean = (v, max = 60) => String(v || "").trim().slice(0, max);
const ROLES = ["admin", "editor", "viewer"];

const view = (team, userId) => {
  const mine = team.members.find((m) => String(m.user) === userId);
  const active = mine.status === "active";
  return {
    id: team._id, name: team.name, role: mine.role, status: mine.status,
    folders: active ? team.folders.map((f) => ({ id: f._id, name: f.name })) : [],
    members: active ? team.members.map((m) => ({ user: m.user, username: m.username, role: m.role, status: m.status })) : [],
  };
};

// loads the team and checks the user's role before running the handler
const withTeam = (roles, fn) => wrap(async (req, res, userId) => {
  const found = await teamFor(req.params.id, userId);
  if (!found) return fail(res, 404, "Team not found");
  if (!roles.includes(found.role)) return fail(res, 403, "Your role does not allow this");
  const stopped = await fn(req, res, found, userId);
  if (stopped) return;
  await found.team.save();
  res.json({ team: view(found.team, userId) });
});
const ANY = ["owner", ...ROLES];
const MANAGE = ["owner", "admin"];

router.get("/", wrap(async (req, res, userId) => {
  const teams = await Team.find({ "members.user": userId });
  res.json({ teams: teams.map((t) => view(t, userId)) });
}));

router.post("/", wrap(async (req, res, userId) => {
  const name = clean(req.body.name);
  if (!name) return fail(res, 400, "Team name is required");
  const user = await mongoose.model("User").findById(userId).select("username");
  const team = await Team.create({ name, members: [{ user: userId, username: user?.username, role: "owner", status: "active" }] });
  res.status(201).json({ team: view(team, userId) });
}));

router.post("/:id/invite", withTeam(MANAGE, async (req, res, { team, role }) => {
  const newRole = ROLES.includes(req.body.role) ? req.body.role : "viewer";
  if (newRole === "admin" && role !== "owner") return fail(res, 403, "Only the owner can add admins");
  const username = clean(req.body.username).replace(/^@/, "").toLowerCase();
  const user = username && await mongoose.model("User").findOne({ username }).select("_id username");
  if (!user) return fail(res, 404, "No user with that username");
  if (team.members.some((m) => String(m.user) === String(user._id))) return fail(res, 400, "Already a member or invited");
  team.members.push({ user: user._id, username: user.username, role: newRole });
}));

// the invited person accepts or declines
router.post("/:id/respond", wrap(async (req, res, userId) => {
  const team = mongoose.isValidObjectId(req.params.id) &&
    await Team.findOne({ _id: req.params.id, members: { $elemMatch: { user: userId, status: "invited" } } });
  if (!team) return fail(res, 404, "Invitation not found");
  if (req.body.accept) team.members.find((m) => String(m.user) === userId).status = "active";
  else team.members = team.members.filter((m) => String(m.user) !== userId);
  await team.save();
  res.json({ ok: true });
}));

router.patch("/:id/members/:userId", withTeam(["owner"], async (req, res, { team }) => {
  const member = team.members.find((m) => String(m.user) === req.params.userId);
  if (!member || member.role === "owner") return fail(res, 400, "This role cannot be changed");
  if (!ROLES.includes(req.body.role)) return fail(res, 400, "Unknown role");
  member.role = req.body.role;
}));

// remove a member, or leave the team yourself
router.delete("/:id/members/:userId", withTeam(ANY, async (req, res, { team, role }, userId) => {
  const member = team.members.find((m) => String(m.user) === req.params.userId);
  if (!member) return fail(res, 404, "Member not found");
  if (member.role === "owner") return fail(res, 400, "The owner cannot be removed");
  const self = req.params.userId === userId;
  const allowed = self || role === "owner" || (role === "admin" && member.role !== "admin");
  if (!allowed) return fail(res, 403, "Your role does not allow this");
  team.members = team.members.filter((m) => m !== member);
  if (self) {
    await team.save();
    res.json({ left: true });
    return true;
  }
}));

router.post("/:id/folders", withTeam(["owner", "admin", "editor"], async (req, res, { team }) => {
  const name = clean(req.body.name);
  if (!name) return fail(res, 400, "Folder name is required");
  if (team.folders.length >= 100) return fail(res, 400, "Too many folders");
  team.folders.push({ name });
}));

// documents in a removed folder stay in the team, outside any folder
router.delete("/:id/folders/:folderId", withTeam(MANAGE, async (req, res, { team }) => {
  if (!mongoose.isValidObjectId(req.params.folderId)) return fail(res, 404, "Folder not found");
  await mongoose.model("WorkDoc").updateMany({ team: team._id, folder: req.params.folderId }, { $set: { folder: null } });
  team.folders = team.folders.filter((f) => String(f._id) !== req.params.folderId);
}));

module.exports = router;