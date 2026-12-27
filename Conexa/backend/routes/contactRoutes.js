const express = require("express");
const router = express.Router();

const {
  getContacts,
  getRequests,
  searchUsers,
  sendRequest,
  acceptRequest,
  declineRequest,
  removeContact,
  blockUser,
} = require("../controllers/contactController");

const authModule = require("../middleware/authMiddleware");

const authMiddleware =
  typeof authModule === "function"
    ? authModule
    : authModule.protect ||
      authModule.authMiddleware ||
      authModule.authenticate;

if (typeof authMiddleware !== "function") {
  throw new Error("Contact routes: invalid authentication middleware.");
}

// Get accepted friends.
// Supports both endpoints for compatibility.
router.get("/", authMiddleware, getContacts);
router.get("/friends", authMiddleware, getContacts);

// Friend requests and user search.
router.get("/requests", authMiddleware, getRequests);
router.get("/search", authMiddleware, searchUsers);

// Send, accept, and decline friend requests.
router.post("/request/:id", authMiddleware, sendRequest);
router.post("/accept/:requestId", authMiddleware, acceptRequest);
router.post("/decline/:requestId", authMiddleware, declineRequest);

// Block a user and remove a friend.
router.post("/block/:id", authMiddleware, blockUser);
router.delete("/:id", authMiddleware, removeContact);

// ----- Settings: blocked list, unblock, find by username -----
const User = require("../models/User");
const Friendship = require("../models/Friendship");

const safe = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (error) { console.error("contacts:", error.message); res.status(500).json({ message: "Something went wrong" }); }
};

router.get("/blocked", authMiddleware, safe(async (req, res) => {
  const rows = await Friendship.find({ requester: req.user._id, status: "blocked" })
    .populate("recipient", "name username");
  res.json({ success: true, users: rows.map((r) => r.recipient).filter(Boolean) });
}));

router.delete("/block/:id", authMiddleware, safe(async (req, res) => {
  // Only the person who blocked can unblock.
  const result = await Friendship.deleteOne({ requester: req.user._id, recipient: req.params.id, status: "blocked" });
  if (!result.deletedCount) return res.status(404).json({ message: "You have not blocked this user" });
  res.json({ success: true });
}));

router.get("/user/:username", authMiddleware, safe(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), status: "active" })
    .select("name username");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ success: true, user });
}));

module.exports = router;