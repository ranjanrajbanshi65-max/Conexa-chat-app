const express = require("express");
const mongoose = require("mongoose");

const Group = require("../models/Group");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const {
  MAX_MEMBERS,
  findUserGroup,
  canManageGroup,
} = require("../services/groupService");

const router = express.Router();

// Same lookup order as groupController, so both files read the user ID the same way.
const getUserId = (req) =>
  String(
    req.user?.userId ||
      req.user?.id ||
      req.user?._id ||
      req.userId ||
      ""
  );

// POST /api/group-feature/:groupId/members
router.post(
  "/:groupId/members",
  authMiddleware,
  async (req, res) => {
    try {
      const { groupId } = req.params;
      const actorId = getUserId(req);

      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid group ID.",
        });
      }

      if (!mongoose.Types.ObjectId.isValid(actorId)) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      const group = await findUserGroup(groupId, actorId);

      // Soft-deleted group ko "not found" maano
      if (!group || group.isActive === false) {
        return res.status(404).json({
          success: false,
          message: "Group not found or access denied.",
        });
      }

      if (!canManageGroup(group, actorId)) {
        return res.status(403).json({
          success: false,
          message:
            "Only group owners and admins can add members.",
        });
      }

      const requested = Array.isArray(req.body?.userIds)
        ? req.body.userIds
        : [];

      const requestedIds = [
        ...new Set(
          requested
            .map((value) => String(value || "").trim())
            .filter(Boolean)
        ),
      ];

      if (!requestedIds.length) {
        return res.status(400).json({
          success: false,
          message: "Select at least one friend.",
        });
      }

      if (
        requestedIds.some(
          (id) => !mongoose.Types.ObjectId.isValid(id)
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "One or more user IDs are invalid.",
        });
      }

      const alreadyInGroup = new Set(
        (group.members || []).map((member) =>
          String(member.user?._id || member.user)
        )
      );

      const newIds = requestedIds.filter(
        (id) => id !== actorId && !alreadyInGroup.has(id)
      );

      if (!newIds.length) {
        return res.status(200).json({
          success: true,
          message: "Those friends are already in this group.",
          added: [],
        });
      }

      const cap = MAX_MEMBERS;

      if ((group.members?.length || 0) + newIds.length > cap) {
        return res.status(400).json({
          success: false,
          message: `This group can contain only ${cap} members.`,
        });
      }

      // TODO: yahan accepted-friend check aayega (newIds ka actor ke friends mein hona).
      // Iske liye contacts model chahiye.

      const users = await User.find({
        _id: { $in: newIds },
        deletedAt: null,
        status: { $nin: ["suspended", "banned"] },
      }).select("_id name username avatar email");

      const userMap = new Map(
        users.map((user) => [String(user._id), user])
      );

      const missing = newIds.filter(
        (id) => !userMap.has(id)
      );

      if (missing.length) {
        return res.status(400).json({
          success: false,
          message:
            "One or more accounts do not exist or are unavailable.",
        });
      }

      for (const id of newIds) {
        group.members.push({
          user: userMap.get(id)._id,
          role: "member",
          banned: false,
        });
      }

      group.maxMembers = cap;

      await group.save();

      const updatedGroup = await Group.findById(group._id)
        .populate("members.user", "name username avatar email")
        .lean();

      return res.status(200).json({
        success: true,
        message: "Friends added to the group.",
        added: newIds,
        group: updatedGroup,
      });
    } catch (error) {
      console.error("Add group members error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not add group members.",
      });
    }
  }
);

module.exports = router;