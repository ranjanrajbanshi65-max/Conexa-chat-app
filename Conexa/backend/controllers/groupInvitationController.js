const crypto = require("crypto");

const Group = require("../models/Group");
const GroupInvitation = require("../models/GroupInvitation");
const User = require("../models/User");

const {
  findUserGroup,
  getMemberRole,
  createInvitation,
  hashToken,
} = require("../services/groupService");

const getUserId = (req) => {
  return (
    req.user?.userId ||
    req.user?.id ||
    req.user?._id
  )?.toString();
};

const getTokenHash = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

// ============================================================
// CREATE INVITATION
// ============================================================

const create = async (req, res) => {
  try {
    const inviterId = getUserId(req);
    const { groupId } = req.params;

    const {
      inviteeEmail = "",
      inviteeUser = null,
      source = "conexa",
    } = req.body;

    const result =
      await createInvitation({
        groupId,
        inviterId,
        inviteeEmail,
        inviteeUser,
        source,
      });

    return res.status(201).json({
      success: true,
      message:
        "Invitation created successfully",
      invitation: {
        id: result.invitation._id,
        expiresAt:
          result.expiresAt,
        status:
          result.invitation.status,
      },
      inviteUrl: result.inviteUrl,
    });
  } catch (error) {
    console.error(
      "Create invitation error:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error.message ||
        "Failed to create invitation",
    });
  }
};

// ============================================================
// PREVIEW INVITATION
// ============================================================

const preview = async (req, res) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Invitation token is required",
      });
    }

    const tokenHash =
      getTokenHash(token);

    const invitation =
      await GroupInvitation.findOne({
        tokenHash,
      })
        .populate(
          "group",
          "name description category privacy avatar members maxMembers"
        )
        .populate(
          "inviter",
          "name username avatar"
        );

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found",
      });
    }

    if (
      invitation.status !== "pending"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This invitation is no longer active",
      });
    }

    if (
      invitation.expiresAt <
      new Date()
    ) {
      invitation.status = "expired";
      await invitation.save();

      return res.status(410).json({
        success: false,
        message: "Invitation has expired",
      });
    }

    return res.json({
      success: true,
      invitation: {
        id: invitation._id,
        status: invitation.status,
        expiresAt:
          invitation.expiresAt,
        inviteeEmail:
          invitation.inviteeEmail,
        group: invitation.group,
        inviter: invitation.inviter,
      },
    });
  } catch (error) {
    console.error(
      "Preview invitation error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to preview invitation",
    });
  }
};

// ============================================================
// ACCEPT INVITATION
// ============================================================

const accept = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { token } = req.params;

    const tokenHash =
      getTokenHash(token);

    const invitation =
      await GroupInvitation.findOne({
        tokenHash,
      });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found",
      });
    }

    if (
      invitation.status !== "pending"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This invitation is no longer active",
      });
    }

    if (
      invitation.expiresAt <
      new Date()
    ) {
      invitation.status = "expired";
      await invitation.save();

      return res.status(410).json({
        success: false,
        message: "Invitation has expired",
      });
    }

    const group =
      await Group.findOne({
        _id: invitation.group,
        isActive: true,
      });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group no longer exists",
      });
    }

    const alreadyMember =
      group.members.some(
        (member) =>
          member.user.toString() ===
          userId
      );

    if (alreadyMember) {
      invitation.status = "accepted";
      invitation.acceptedBy = userId;
      invitation.acceptedAt =
        new Date();

      await invitation.save();

      return res.json({
        success: true,
        message:
          "You are already a member of this group",
        groupId: group._id,
      });
    }

    if (
      group.members.length >=
      group.maxMembers
    ) {
      return res.status(409).json({
        success: false,
        message:
          "This group has reached its member limit",
      });
    }

    if (
      invitation.inviteeUser &&
      invitation.inviteeUser.toString() !==
        userId
    ) {
      return res.status(403).json({
        success: false,
        message:
          "This invitation belongs to another user",
      });
    }

    if (
      invitation.inviteeEmail
    ) {
      const user =
        await User.findById(userId).select(
          "email"
        );

      if (
        user?.email &&
        user.email.toLowerCase() !==
          invitation.inviteeEmail
            .toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message:
            "This invitation was sent to another email address",
        });
      }
    }

    group.members.push({
      user: userId,
      role: "member",
    });

    await group.save();

    invitation.status = "accepted";
    invitation.acceptedBy = userId;
    invitation.acceptedAt =
      new Date();

    await invitation.save();

    return res.json({
      success: true,
      message:
        "Invitation accepted successfully",
      group,
    });
  } catch (error) {
    console.error(
      "Accept invitation error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to accept invitation",
    });
  }
};

// ============================================================
// REJECT INVITATION
// ============================================================

const reject = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { token } = req.params;

    const tokenHash =
      getTokenHash(token);

    const invitation =
      await GroupInvitation.findOne({
        tokenHash,
      });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found",
      });
    }

    if (
      invitation.inviteeUser &&
      invitation.inviteeUser.toString() !==
        userId
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    invitation.status = "rejected";

    await invitation.save();

    return res.json({
      success: true,
      message:
        "Invitation rejected",
    });
  } catch (error) {
    console.error(
      "Reject invitation error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to reject invitation",
    });
  }
};

// ============================================================
// PENDING INVITATIONS
// ============================================================

const pending = async (req, res) => {
  try {
    const userId = getUserId(req);

    const user =
      await User.findById(userId).select(
        "email"
      );

    const conditions = [
      {
        inviteeUser: userId,
      },
    ];

    if (user?.email) {
      conditions.push({
        inviteeEmail:
          user.email.toLowerCase(),
      });
    }

    const invitations =
      await GroupInvitation.find({
        status: "pending",
        expiresAt: {
          $gt: new Date(),
        },
        $or: conditions,
      })
        .populate(
          "group",
          "name description category privacy avatar members maxMembers"
        )
        .populate(
          "inviter",
          "name username avatar"
        )
        .sort({
          createdAt: -1,
        });

    return res.json({
      success: true,
      invitations,
    });
  } catch (error) {
    console.error(
      "Pending invitations error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to load invitations",
    });
  }
};

module.exports = {
  create,
  preview,
  accept,
  reject,
  pending,
};