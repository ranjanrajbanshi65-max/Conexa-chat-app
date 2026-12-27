const mongoose = require("mongoose");

const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");

const {
  MAX_MEMBERS,
  createGroup,
  findUserGroup,
  getMemberRole,
} = require("../services/groupService");

const getUserId = (req) => {
  return (
    req.user?.userId ||
    req.user?.id ||
    req.user?._id
  )?.toString();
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

    const populatedGroup =
      await Group.findById(group._id)
        .populate(
          "owner",
          "name username avatar email"
        )
        .populate(
          "members.user",
          "name username avatar email"
        );

    return res.status(201).json({
      success: true,
      message: "Group created successfully",
      group: populatedGroup,
    });
  } catch (error) {
    console.error(
      "Create group error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message ||
        "Failed to create group",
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

    const groups =
      await Group.find({
        isActive: true,
        members: {
          $elemMatch: {
            user: userId,
            banned: false,
          },
        },
      })
        .populate(
          "owner",
          "name username avatar"
        )
        .populate(
          "members.user",
          "name username avatar"
        )
        .sort({
          lastActivityAt: -1,
        });

    return res.json({
      success: true,
      groups,
      count: groups.length,
    });
  } catch (error) {
    console.error(
      "List groups error:",
      error
    );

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

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    const group = await findUserGroup(
      groupId,
      userId
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or access denied",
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
    console.error(
      "Get group error:",
      error
    );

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

    const group = await findUserGroup(
      groupId,
      userId
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or access denied",
      });
    }

    const role = getMemberRole(
      group,
      userId
    );

    if (!["owner", "admin"].includes(role)) {
      return res.status(403).json({
        success: false,
        message:
          "Only owner or admin can update the group",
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
      if (
        req.body[field] !== undefined
      ) {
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
    console.error(
      "Update group error:",
      error
    );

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
    const { groupId, userId: memberId } =
      req.params;

    const group = await findUserGroup(
      groupId,
      userId
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or access denied",
      });
    }

    const actorRole = getMemberRole(
      group,
      userId
    );

    if (
      !["owner", "admin"].includes(
        actorRole
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only owner or admin can remove members",
      });
    }

    const targetMember =
      group.members.find(
        (member) =>
          member.user.toString() ===
          memberId
      );

    if (!targetMember) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    if (
      targetMember.role === "owner"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "The group owner cannot be removed",
      });
    }

    if (
      actorRole === "admin" &&
      targetMember.role === "admin"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "An admin cannot remove another admin",
      });
    }

    group.members = group.members.filter(
      (member) =>
        member.user.toString() !==
        memberId
    );

    await group.save();

    return res.json({
      success: true,
      message: "Member removed successfully",
    });
  } catch (error) {
    console.error(
      "Remove member error:",
      error
    );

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

    const group = await findUserGroup(
      groupId,
      userId
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or access denied",
      });
    }

    const role = getMemberRole(
      group,
      userId
    );

    if (role === "owner") {
      return res.status(400).json({
        success: false,
        message:
          "Owner cannot leave the group. Transfer ownership or delete the group.",
      });
    }

    group.members = group.members.filter(
      (member) =>
        member.user.toString() !==
        userId
    );

    await group.save();

    return res.json({
      success: true,
      message: "You left the group",
    });
  } catch (error) {
    console.error(
      "Leave group error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to leave group",
    });
  }
};

// ============================================================
// UPDATE MEMBER ROLE
// ============================================================

const updateMemberRole = async (
  req,
  res
) => {
  try {
    const userId = getUserId(req);
    const { groupId, userId: memberId } =
      req.params;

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

    const group = await findUserGroup(
      groupId,
      userId
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or access denied",
      });
    }

    const actorRole = getMemberRole(
      group,
      userId
    );

    if (actorRole !== "owner") {
      return res.status(403).json({
        success: false,
        message:
          "Only the owner can change member roles",
      });
    }

    const member =
      group.members.find(
        (item) =>
          item.user.toString() ===
          memberId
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
        message:
          "Owner role cannot be changed",
      });
    }

    member.role = role;

    await group.save();

    return res.json({
      success: true,
      message:
        "Member role updated successfully",
    });
  } catch (error) {
    console.error(
      "Update member role error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to update member role",
    });
  }
};

// ============================================================
// DELETE GROUP
// ============================================================

const deleteGroup = async (
  req,
  res
) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    const group = await Group.findOne({
      _id: groupId,
      owner: userId,
      isActive: true,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message:
          "Group not found or only the owner can delete it",
      });
    }

    group.isActive = false;

    await group.save();

    await GroupMessage.updateMany(
      {
        group: groupId,
      },
      {
        $set: {
          deleted: true,
        },
      }
    );

    return res.json({
      success: true,
      message: "Group deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete group error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to delete group",
    });
  }
};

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