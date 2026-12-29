const mongoose = require("mongoose");

const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");

const {
  createGroup,
  findUserGroup,
  getMemberRole,
} = require("../services/groupService");

// ============================================================
// HELPERS
// ============================================================

const getUserId = (req) => {
  return (
    req.user?.userId ||
    req.user?.id ||
    req.user?._id
  )?.toString();
};

const isValidId = (value) =>
  mongoose.Types.ObjectId.isValid(
    String(value || "")
  );

// Deleted groups (isActive: false) behave like groups that do not exist.
const findActiveGroup = async (groupId, userId) => {
  if (!isValidId(groupId) || !isValidId(userId)) {
    return null;
  }

  const group = await findUserGroup(groupId, userId);

  if (!group || group.isActive === false) {
    return null;
  }

  return group;
};

// Sends "group:deleted" to the group's open chat room and to every
// member's personal room. A socket in several rooms gets the event once.
// Requires app.set("io", io) in server.js.
const notifyGroupDeleted = (req, group) => {
  const io = req.app.get("io");

  if (!io) return;

  const rooms = [
    `group:${group._id}`,
    ...group.members.map(
      (member) =>
        `user:${String(member.user?._id || member.user)}`
    ),
  ];

  io.to(rooms).emit("group:deleted", {
    groupId: String(group._id),
  });
};

// ============================================================
// CREATE GROUP
// ============================================================

const create = async (req, res) => {
  try {
    const ownerId = getUserId(req);

    if (!ownerId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const {
      name,
      description = "",
      category = "personal",
      privacy = "private",
      avatar = "",
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    const group = await createGroup({
      name: String(name).trim(),
      description: String(description).trim(),
      category,
      privacy,
      ownerId,
      avatar,
    });

    const populatedGroup = await Group.findById(group._id)
      .populate("owner", "name username avatar email")
      .populate("members.user", "name username avatar email");

    return res.status(201).json({
      success: true,
      message: "Group created successfully",
      group: populatedGroup,
    });
  } catch (error) {
    console.error("Create group error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create group",
    });
  }
};

// ============================================================
// LIST MY GROUPS
// ============================================================

const list = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const groups = await Group.find({
      isActive: true,
      members: {
        $elemMatch: {
          user: userId,
          banned: false,
        },
      },
    })
      .populate("owner", "name username avatar")
      .populate("members.user", "name username avatar")
      .sort({ lastActivityAt: -1 });

    return res.json({
      success: true,
      groups,
      count: groups.length,
    });
  } catch (error) {
    console.error("List groups error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load groups",
    });
  }
};

// ============================================================
// GET GROUP
// ============================================================

const getOne = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    if (!isValidId(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    await group.populate([
      {
        path: "owner",
        select: "name username avatar email",
      },
      {
        path: "members.user",
        select: "name username avatar email",
      },
    ]);

    return res.json({
      success: true,
      group,
    });
  } catch (error) {
    console.error("Get group error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load group",
    });
  }
};

// ============================================================
// UPDATE GROUP
// ============================================================

const update = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    const role = getMemberRole(group, userId);

    if (!["owner", "admin"].includes(role)) {
      return res.status(403).json({
        success: false,
        message: "Only owner or admin can update the group",
      });
    }

    const allowedFields = [
      "name",
      "description",
      "category",
      "privacy",
      "avatar",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        group[field] =
          typeof req.body[field] === "string"
            ? req.body[field].trim()
            : req.body[field];
      }
    });

    await group.save();

    await group.populate([
      {
        path: "owner",
        select: "name username avatar email",
      },
      {
        path: "members.user",
        select: "name username avatar email",
      },
    ]);

    return res.json({
      success: true,
      message: "Group updated successfully",
      group,
    });
  } catch (error) {
    console.error("Update group error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update group",
    });
  }
};

// ============================================================
// REMOVE MEMBER
// ============================================================

const removeMember = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId, userId: memberId } = req.params;

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    const actorRole = getMemberRole(group, userId);

    if (!["owner", "admin"].includes(actorRole)) {
      return res.status(403).json({
        success: false,
        message: "Only owner or admin can remove members",
      });
    }

    const targetMember = group.members.find(
      (member) =>
        String(member.user?._id || member.user) === memberId
    );

    if (!targetMember) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    if (targetMember.role === "owner") {
      return res.status(400).json({
        success: false,
        message: "The group owner cannot be removed",
      });
    }

    if (actorRole === "admin" && targetMember.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "An admin cannot remove another admin",
      });
    }

    group.members = group.members.filter(
      (member) =>
        String(member.user?._id || member.user) !== memberId
    );

    await group.save();

    return res.json({
      success: true,
      message: "Member removed successfully",
    });
  } catch (error) {
    console.error("Remove member error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove member",
    });
  }
};

// ============================================================
// LEAVE GROUP
// ============================================================

const leave = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    const role = getMemberRole(group, userId);

    if (role === "owner") {
      return res.status(400).json({
        success: false,
        message:
          "Owner cannot leave the group. Transfer ownership or delete the group.",
      });
    }

    group.members = group.members.filter(
      (member) =>
        String(member.user?._id || member.user) !== userId
    );

    await group.save();

    return res.json({
      success: true,
      message: "You left the group",
    });
  } catch (error) {
    console.error("Leave group error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to leave group",
    });
  }
};

// ============================================================
// UPDATE MEMBER ROLE
// ============================================================

const updateMemberRole = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId, userId: memberId } = req.params;
    const { role } = req.body;

    const allowedRoles = [
      "admin",
      "moderator",
      "member",
      "guest",
    ];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member role",
      });
    }

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    const actorRole = getMemberRole(group, userId);

    if (actorRole !== "owner") {
      return res.status(403).json({
        success: false,
        message: "Only the owner can change member roles",
      });
    }

    const member = group.members.find(
      (item) =>
        String(item.user?._id || item.user) === memberId
    );

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    if (member.role === "owner") {
      return res.status(400).json({
        success: false,
        message: "Owner role cannot be changed",
      });
    }

    member.role = role;

    await group.save();

    return res.json({
      success: true,
      message: "Member role updated successfully",
    });
  } catch (error) {
    console.error("Update member role error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update member role",
    });
  }
};

// ============================================================
// DELETE GROUP (owner only, soft delete)
// ============================================================

const deleteGroup = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    if (!isValidId(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    const group = await findActiveGroup(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied",
      });
    }

    if (String(group.owner) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "Only the group owner can delete this group",
      });
    }

    // Soft delete: group list and every group route now ignore it.
    await Group.updateOne(
      { _id: group._id },
      { $set: { isActive: false } }
    );

    // Hide all messages of this group.
    await GroupMessage.updateMany(
      { group: group._id },
      { $set: { deleted: true } }
    );

    notifyGroupDeleted(req, group);

    return res.json({
      success: true,
      message: "Group deleted successfully",
      groupId: String(group._id),
    });
  } catch (error) {
    console.error("Delete group error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete group",
    });
  }
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
  create,
  list,
  getOne,
  update,
  removeMember,
  leave,
  updateMemberRole,
  deleteGroup,
};