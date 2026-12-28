// Shared by workspaceRoutes.js and teamRoutes.js. Save in backend/routes.
const mongoose = require("mongoose");

// your existing login check
const authModule = require("../middleware/authMiddleware");
const auth = typeof authModule === "function" ? authModule
  : authModule.protect || authModule.authMiddleware || authModule.verifyToken || authModule.auth;
if (typeof auth !== "function")
  throw new Error(`Login middleware not found. authMiddleware exports: ${Object.keys(authModule).join(", ")}`);

const Team = mongoose.model("WorkTeam", new mongoose.Schema({
  name: { type: String, required: true, maxlength: 60 },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    username: String,
    role: { type: String, enum: ["owner", "admin", "editor", "viewer"], default: "viewer" },
    status: { type: String, enum: ["invited", "active"], default: "invited" },
  }],
  folders: [{ name: { type: String, maxlength: 60 } }],
}, { timestamps: true, optimisticConcurrency: true }));

const me = (req) => String(req.user?._id || req.user?.id || req.userId || "");
const fail = (res, code, message) => res.status(code).json({ message });
const wrap = (fn) => (req, res) => {
  if (!me(req)) return fail(res, 401, "Please log in");
  return fn(req, res, me(req)).catch((err) => {
    console.error(err);
    fail(res, 500, "Workspace server error");
  });
};

// the team, only if this user is an active member
const teamFor = async (teamId, userId) => {
  if (!mongoose.isValidObjectId(teamId)) return null;
  const team = await Team.findOne({ _id: teamId, members: { $elemMatch: { user: userId, status: "active" } } });
  if (!team) return null;
  return { team, role: team.members.find((m) => String(m.user) === userId).role };
};

module.exports = { auth, Team, me, fail, wrap, teamFor };