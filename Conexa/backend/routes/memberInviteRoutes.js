const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  createMemberInvite,
  validateMemberInvite,
} = require("../controllers/memberInviteController");

const router = express.Router();

// Public: validate an invitation before registration.
router.get("/validate/:token", validateMemberInvite);

// Protected: create an invitation.
router.post("/", authMiddleware, createMemberInvite);

module.exports = router;