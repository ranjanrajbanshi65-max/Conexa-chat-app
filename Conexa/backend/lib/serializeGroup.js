// Turns a Group document (+ its pending invites) into the JSON the React app uses.
module.exports = function serializeGroup(group, invites = [], viewerId) {
  const viewer = group.members.find((m) => String(m.user) === String(viewerId));
  const viewerIsAdmin = viewer?.role === 'Admin';

  return {
    id: String(group._id),
    name: group.name,
    description: group.description,
    maxMembers: group.maxMembers,
    secure: group.secure,
    ownerId: String(group.owner),
    myRole: viewer?.role || null,
    members: group.members.map((m) => ({
      userId: String(m.user),
      name: m.name,
      avatar: m.avatar,
      role: m.role,
      joinedAt: m.joinedAt
    })),
    // Only admins see who has been invited but has not joined yet
    pendingInvites: viewerIsAdmin
      ? invites.map((i) => ({
          id: String(i._id),
          invitee: i.invitee,
          platform: i.platform,
          expiresAt: i.expiresAt
        }))
      : []
  };
};