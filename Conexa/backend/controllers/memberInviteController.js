const crypto = require("crypto");
const Invite = require("../models/Invite");
const User = require("../models/User");

const TOKEN_BYTES = 32;
const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const getUserId = (req) =>
  req.user?._id || req.user?.id || req.user?.userId;

const createMemberInvite = async (req, res) => {
  try {
    const inviterId = getUserId(req);

    if (!inviterId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in to invite a member.",
      });
    }

    const rawToken = crypto
      .randomBytes(TOKEN_BYTES)
      .toString("hex");

    const expiresAt = new Date(
      Date.now() + INVITE_LIFETIME_MS
    );

    await Invite.create({
      inviter: inviterId,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    const frontendUrl = (
      process.env.CLIENT_ORIGIN || "http://localhost:5173"
    ).replace(/\/+$/, "");

    return res.status(201).json({
      success: true,
      message: "Member invitation created.",
      inviteUrl:
        `${frontendUrl}/register?invite=${encodeURIComponent(rawToken)}`,
      expiresAt,
    });
  } catch (error) {
    console.error("Create member invite error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create the invitation.",
    });
  }
};

const validateMemberInvite = async (req, res) => {
  try {
    const token = String(req.params.token || "");

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: "This invitation link is invalid.",
      });
    }

    const invite = await Invite.findOne({
      tokenHash: hashToken(token),
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).populate("inviter", "name username");

    if (!invite) {
      return res.status(404).json({
        success: false,
        valid: false,
        message: "This invitation is expired or has already been used.",
      });
    }

    return res.json({
      success: true,
      valid: true,
      invitedBy:
        invite.inviter?.name ||
        invite.inviter?.username ||
        "A Conexa member",
      expiresAt: invite.expiresAt,
    });
  } catch (error) {
    console.error("Validate member invite error:", error);

    return res.status(500).json({
      success: false,
      valid: false,
      message: "Could not check this invitation.",
    });
  }
};

module.exports = {
  createMemberInvite,
  validateMemberInvite,
  hashToken,
};