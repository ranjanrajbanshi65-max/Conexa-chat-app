const router = require('express').Router();
const crypto = require('crypto');
const ChatGroup = require('../models/ChatGroup');
const GroupInvite = require('../models/GroupInvite');
const groupAuth = require('../middleware/groupAuth');
const { initials, serializeGroup } = require('../lib/groupHelpers');

router.use(groupAuth);

const INVITE_DAYS = 7;

const isAdmin = (group, userId) =>
  group.members.some((m) => String(m.user) === String(userId) && m.role === 'Admin');

const livePendingInvites = (groupIds) =>
  GroupInvite.find({ group: { $in: groupIds }, status: 'pending', expiresAt: { $gt: new Date() } });

// My groups
router.get('/', async (req, res) => {
  try {
    const me = req.groupUser.id;
    const groups = await ChatGroup.find({ 'members.user': me }).sort({ createdAt: -1 });
    const invites = await livePendingInvites(groups.map((g) => g._id));
    res.json(
      groups.map((g) =>
        serializeGroup(g, invites.filter((i) => String(i.group) === String(g._id)), me)
      )
    );
      // Pehle se login ho to server se apni detail le lo
  useEffect(() => {
    if (me || !getToken()) return;

    api("/auth/me")
      .then((response) => {
        if (response?.user) setMe(response.user);
      })
      .catch((error) => console.error("Could not load user:", error));
  }, [me]);
  
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load groups.' });
  }
});

// Create a group (creator becomes Admin)
router.post('/', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Group name is required.' });

    const { id, name: myName } = req.groupUser;
    const group = await ChatGroup.create({
      name,
      description: String(req.body.description || '').trim() || undefined,
      owner: id,
      members: [{ user: id, name: myName, avatar: initials(myName), role: 'Admin' }]
    });
    res.status(201).json(serializeGroup(group, [], id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create the group.' });
  }
});

// Delete a group (owner only)
router.delete('/:id', async (req, res) => {
  try {
    const group = await ChatGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found.' });
    if (String(group.owner) !== req.groupUser.id) {
      return res.status(403).json({ message: 'Only the group owner can delete it.' });
    }
    await GroupInvite.deleteMany({ group: group._id });
    await group.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not delete the group.' });
  }
});

// Create an invite link (admin only)
router.post('/:id/invites', async (req, res) => {
  try {
    const group = await ChatGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found.' });
    if (!isAdmin(group, req.groupUser.id)) {
      return res.status(403).json({ message: 'Only admins can invite people.' });
    }

    const pendingCount = await GroupInvite.countDocuments({
      group: group._id,
      status: 'pending',
      expiresAt: { $gt: new Date() }
    });
    if (group.members.length + pendingCount >= group.maxMembers) {
      return res.status(400).json({
        message: `Group is full (max ${group.maxMembers} members including pending invites).`
      });
    }

    const invitee = String(req.body.invitee || '').trim().slice(0, 80) || undefined;
    const platform = String(req.body.platform || 'link').slice(0, 20);

    const invite = await GroupInvite.create({
      token: crypto.randomBytes(24).toString('hex'),
      group: group._id,
      invitedBy: req.groupUser.id,
      invitee,
      platform,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000)
    });

    const base = (process.env.CLIENT_URL || req.get('origin') || 'http://localhost:5173').replace(/\/$/, '');
    res.status(201).json({
      link: `${base}/join/${invite.token}`,
      invite: { id: String(invite._id), invitee: invite.invitee, platform: invite.platform, expiresAt: invite.expiresAt }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create the invite.' });
  }
});

// Cancel a pending invite (admin only)
router.delete('/:id/invites/:inviteId', async (req, res) => {
  try {
    const group = await ChatGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found.' });
    if (!isAdmin(group, req.groupUser.id)) {
      return res.status(403).json({ message: 'Only admins can cancel invites.' });
    }
    await GroupInvite.updateOne(
      { _id: req.params.inviteId, group: group._id, status: 'pending' },
      { status: 'revoked' }
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not cancel the invite.' });
  }
});

// Remove a member (admin only; owner cannot be removed)
router.delete('/:id/members/:userId', async (req, res) => {
  try {
    const group = await ChatGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found.' });
    if (!isAdmin(group, req.groupUser.id)) {
      return res.status(403).json({ message: 'Only admins can remove members.' });
    }
    if (String(group.owner) === req.params.userId) {
      return res.status(400).json({ message: 'The group owner cannot be removed.' });
    }
    group.members = group.members.filter((m) => String(m.user) !== req.params.userId);
    await group.save();
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not remove the member.' });
  }
});

module.exports = router;