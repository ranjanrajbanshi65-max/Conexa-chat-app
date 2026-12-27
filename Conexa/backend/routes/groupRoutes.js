const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  create,
  list,
  getOne,
  update,
  removeMember,
  leave,
  updateMemberRole,
  deleteGroup,
} = require("../controllers/groupController");

const router = express.Router();

// All group operations require an authenticated account.
router.use(authMiddleware);

// List groups belonging to the authenticated user.
router.get("/", list);

// Create a group; the authenticated user becomes its owner.
router.post("/", create);

// Get one group.
router.get("/:groupId", getOne);

// Update group details.
router.patch("/:groupId", update);

// Leave a group.
router.post("/:groupId/leave", leave);

// Remove a member.
router.delete("/:groupId/members/:userId", removeMember);

// Change a member's role.
router.patch("/:groupId/members/:userId/role", updateMemberRole);

// Delete a group.
router.delete("/:groupId", deleteGroup);

module.exports = router;