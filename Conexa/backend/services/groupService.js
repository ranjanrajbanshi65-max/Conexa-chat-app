const crypto = require("crypto");

const Group = require("../models/Group");
const GroupInvitation = require("../models/GroupInvitation");

const MAX_MEMBERS = 6;
const INVITE_HOURS = 48;

const normalizeUserId = (userId) => {
  if (!userId) return null;

  return userId.toString();
};

const hashToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

const createSecureToken = () => {
  return crypto.randomBytes(32).toString("hex");
};

const createGroup = async ({
  name,
  description = "",
  category = "personal",
  privacy = "private",
  ownerId,
  avatar = "",
}) => {
  const generalChannelId =
    new crypto.randomBytes(12).toString("hex");

  const group = new Group({
    name,
    description,
    category,
    privacy,
    owner: ownerId,
    maxMembers: MAX_MEMBERS,
    avatar,

    members: [
      {
        user: ownerId,
        role: "owner",
      },
    ],

    channels: [
      {
        name: "General",
        type: "text",
        description: "General group discussion",
        isPrivate: false,
        createdBy: ownerId,
      },

      {
        name: "Announcements",
        type: "announcement",
        description: "Important group announcements",
        isPrivate: false,
        createdBy: ownerId,
      },
    ],
  });

  await group.save();

  return group;
};

const findUserGroup = async (
  groupId,
  userId
) => {
  return Group.findOne({
    _id: groupId,
    isActive: true,
    "members.user": userId,
    "members.banned": false,
  });
};

const getMemberRole = (
  group,
  userId
) => {
  const member = group.members.find(
    (item) =>
      item.user.toString() ===
      normalizeUserId(userId)
  );

  return member?.role || null;
};

const canManageGroup = (
  group,
  userId
) => {
  const role = getMemberRole(
    group,
    userId
  );

  return ["owner", "admin"].includes(role);
};

const canModerateGroup = (
  group,
  userId
) => {
  const role = getMemberRole(
    group,
    userId
  );

  return [
    "owner",
    "admin",
    "moderator",
  ].includes(role);
};

const createInvitation = async ({
  groupId,
  inviterId,
  inviteeEmail = "",
  inviteeUser = null,
  source = "conexa",
}) => {
  const group = await findUserGroup(
    groupId,
    inviterId
  );

  if (!group) {
    throw new Error(
      "Group not found or access denied"
    );
  }

  if (
    group.members.length >=
    group.maxMembers
  ) {
    throw new Error(
      `Group has reached its maximum of ${group.maxMembers} members`
    );
  }

  if (
    !canManageGroup(
      group,
      inviterId
    )
  ) {
    throw new Error(
      "You do not have permission to invite members"
    );
  }

  const token = createSecureToken();

  const tokenHash = hashToken(token);

  const expiresAt = new Date(
    Date.now() +
      INVITE_HOURS *
        60 *
        60 *
        1000
  );

  const invitation =
    await GroupInvitation.create({
      group: groupId,
      inviter: inviterId,
      inviteeEmail:
        inviteeEmail
          ?.trim()
          .toLowerCase() || "",
      inviteeUser:
        inviteeUser || null,
      tokenHash,
      expiresAt,
      source,
    });

  const baseUrl =
    process.env.CLIENT_ORIGIN ||
    process.env.FRONTEND_URL ||
    "http://localhost:5173";

  const inviteUrl =
    `${baseUrl}/group-invite/${token}`;

  return {
    invitation,
    token,
    inviteUrl,
    expiresAt,
  };
};

module.exports = {
  MAX_MEMBERS,
  INVITE_HOURS,
  normalizeUserId,
  hashToken,
  createSecureToken,
  createGroup,
  findUserGroup,
  getMemberRole,
  canManageGroup,
  canModerateGroup,
  createInvitation,
};