
const crypto = require("crypto");

const Group = require("../models/Group");
const GroupInvitation = require("../models/GroupInvitation");

const MAX_MEMBERS = 256;
const INVITE_HOURS = 48;

// ------------------------------------------------------------
// HELPERS
// ------------------------------------------------------------

const normalizeUserId = (userId) => {
  if (!userId) return null;

  if (typeof userId === "object") {
    userId = userId._id || userId.id || userId.user;
  }

  return userId ? String(userId) : null;
};

const hashToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(String(token))
    .digest("hex");
};

const createSecureToken = () => {
  return crypto.randomBytes(32).toString("hex");
};

const getMember = (group, userId) => {
  const normalizedId = normalizeUserId(userId);

  if (!group || !normalizedId) return null;

  return (group.members || []).find((member) => {
    return (
      normalizeUserId(member.user) === normalizedId &&
      member.banned !== true
    );
  }) || null;
};

// ------------------------------------------------------------
// CREATE GROUP
// ------------------------------------------------------------

const createGroup = async ({
  name,
  description = "",
  category = "personal",
  privacy = "private",
  ownerId,
  avatar = "",
}) => {
  if (!ownerId) {
    throw new Error("A group owner is required.");
  }

  const cleanName = String(name || "").trim();

  if (!cleanName) {
    throw new Error("Group name is required.");
  }

  if (cleanName.length > 80) {
    throw new Error("Group name cannot exceed 80 characters.");
  }

  if (String(description).length > 500) {
    throw new Error("Description cannot exceed 500 characters.");
  }

  const group = new Group({
    name: cleanName,
    description: String(description || "").trim(),
    category,
    privacy,
    owner: ownerId,
    maxMembers: MAX_MEMBERS,
    avatar,

    members: [
      {
        user: ownerId,
        role: "owner",
        banned: false,
      },
    ],

    channels: [
      {
        name: "General",
        type: "text",
        description: "Group conversation",
        isPrivate: false,
        createdBy: ownerId,
      },
    ],

    isActive: true,
    lastActivityAt: new Date(),
  });

  await group.save();

  return group;
};

// ------------------------------------------------------------
// FIND GROUP THAT A USER CAN ACCESS
// ------------------------------------------------------------

const findUserGroup = async (groupId, userId) => {
  if (!groupId || !userId) return null;

  return Group.findOne({
    _id: groupId,
    isActive: { $ne: false },
    members: {
      $elemMatch: {
        user: userId,
        banned: { $ne: true },
      },
    },
  });
};

// ------------------------------------------------------------
// MEMBER ROLE AND PERMISSIONS
// ------------------------------------------------------------

const getMemberRole = (group, userId) => {
  const member = getMember(group, userId);

  return member?.role || null;
};

const canManageGroup = (group, userId) => {
  const role = getMemberRole(group, userId);

  return ["owner", "admin"].includes(role);
};

const canModerateGroup = (group, userId) => {
  const role = getMemberRole(group, userId);

  return ["owner", "admin", "moderator"].includes(role);
};

// ------------------------------------------------------------
// ADD MEMBERS
// ------------------------------------------------------------

const addMembers = async ({
  groupId,
  actorId,
  userIds = [],
}) => {
  const group = await findUserGroup(groupId, actorId);

  if (!group) {
    throw new Error("Group not found or access denied.");
  }

  if (!canManageGroup(group, actorId)) {
    throw new Error("You do not have permission to add members.");
  }

  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw new Error("Select at least one friend.");
  }

  const currentIds = new Set(
    group.members.map((member) => normalizeUserId(member.user))
  );

  const newIds = [
    ...new Set(
      userIds
        .map(normalizeUserId)
        .filter(Boolean)
    ),
  ].filter((id) => !currentIds.has(id));

  if (group.members.length + newIds.length > MAX_MEMBERS) {
    throw new Error(
      `This group can have a maximum of ${MAX_MEMBERS} members.`
    );
  }

  for (const userId of newIds) {
    group.members.push({
      user: userId,
      role: "member",
      banned: false,
    });
  }

  group.maxMembers = MAX_MEMBERS;
  group.lastActivityAt = new Date();

  await group.save();

  return group;
};

// ------------------------------------------------------------
// REMOVE MEMBER
// ------------------------------------------------------------

const removeMember = async ({
  groupId,
  actorId,
  memberId,
}) => {
  const group = await findUserGroup(groupId, actorId);

  if (!group) {
    throw new Error("Group not found or access denied.");
  }

  const actor = getMember(group, actorId);
  const target = getMember(group, memberId);

  if (!actor || !target) {
    throw new Error("Group member not found.");
  }

  if (normalizeUserId(memberId) === normalizeUserId(group.owner)) {
    throw new Error("The group owner cannot be removed.");
  }

  const isSelf = normalizeUserId(actorId) === normalizeUserId(memberId);

  if (!isSelf && !canManageGroup(group, actorId)) {
    throw new Error("You cannot remove this group member.");
  }

  group.members = group.members.filter(
    (member) =>
      normalizeUserId(member.user) !== normalizeUserId(memberId)
  );

  group.lastActivityAt = new Date();

  await group.save();

  return group;
};

// ------------------------------------------------------------
// CREATE INVITATION
// ------------------------------------------------------------

const createInvitation = async ({
  groupId,
  inviterId,
  inviteeEmail = "",
  inviteeUser = null,
  source = "conexa",
}) => {
  const group = await findUserGroup(groupId, inviterId);

  if (!group) {
    throw new Error("Group not found or access denied.");
  }

  if (!canManageGroup(group, inviterId)) {
    throw new Error("You do not have permission to invite members.");
  }

  if (group.members.length >= MAX_MEMBERS) {
    throw new Error(
      `This group has reached its ${MAX_MEMBERS}-member limit.`
    );
  }

  const email = String(inviteeEmail || "").trim().toLowerCase();

  const token = createSecureToken();

  const expiresAt = new Date(
    Date.now() + INVITE_HOURS * 60 * 60 * 1000
  );

  const invitation = await GroupInvitation.create({
    group: group._id,
    inviter: inviterId,
    inviteeEmail: email,
    inviteeUser: inviteeUser || null,
    tokenHash: hashToken(token),
    expiresAt,
    source,
  });

  const baseUrl = (
    process.env.CLIENT_ORIGIN ||
    process.env.FRONTEND_URL ||
    "http://localhost:5173"
  ).replace(/\/$/, "");

  const inviteUrl = `${baseUrl}/group-invite/${token}`;

  return {
    invitation,
    token,
    inviteUrl,
    expiresAt,
  };
};

// ------------------------------------------------------------
// EXPORTS
// ------------------------------------------------------------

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
  addMembers,
  removeMember,
  createInvitation,
};
