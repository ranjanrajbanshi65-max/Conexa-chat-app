const router = require('express').Router();
const GroupInvite = require('../models/GroupInvite');
const ChatGroup = require('../models/ChatGroup');
const groupAuth = require('../middleware/groupAuth');
const { initials } = require('../lib/groupHelpers');

const problemWith = (invite) => {
  if (!invite) return 'This invite link is not valid.';
  if (invite.status === 'revoked') return 'This invite was cancelled by the group admin.';
  if (invite.status === 'accepted') return 'This invite link has already been used.';
  if (invite.expiresAt < new Date()) return 'This invite link has expired. Ask for a new one.';
  return null;
};

// PUBLIC: show who invited you and to which group (no login needed)
router.get('/:token', async (req, res) => {
  try {
    const invite = await GroupInvite.findOne({ token: req.params.token })
      .populate('group', 'name description')
      .populate('invitedBy');

    const problem = problemWith(invite);
    if (problem || !invite.group) {
      return res.status(404).json({ valid: false, message: problem || 'This group no longer exists.' });
    }

    const inviter = invite.invitedBy;
    const inviterName =
      inviter?.name || inviter?.fullName || inviter?.username ||
      (inviter?.email ? inviter.email.split('@')[0] : 'A Conexa member');

    res.json({
      valid: true,
      groupName: invite.group.name,
      groupDescription: invite.group.description,
      invitedBy: inviterName
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not check this invite.' });
  }
});

// LOGGED IN: accept the invite and become a member
router.post('/:token/accept', groupAuth, async (req, res) => {
  try {
    const invite = await GroupInvite.findOne({ token: req.params.token });
    const problem = problemWith(invite);
    if (problem) return res.status(400).json({ message: problem });

    const group = await ChatGroup.findById(invite.group);
    if (!group) return res.status(404).json({ message: 'This group no longer exists.' });

    const { id, name } = req.groupUser;

    if (group.members.some((m) => String(m.user) === id)) {
      return res.json({ groupId: String(group._id), alreadyMember: true });
    }
    if (group.members.length >= group.maxMembers) {
      return res.status(400).json({ message: `This group is full (max ${group.maxMembers} members).` });
    }

    group.members.push({ user: id, name, avatar: initials(name), role: 'Member' });
    await group.save();

    invite.status = 'accepted';
    invite.acceptedBy = id;
    await invite.save();

    res.json({ groupId: String(group._id), alreadyMember: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not join the group.' });
  }
});

module.exports = router;