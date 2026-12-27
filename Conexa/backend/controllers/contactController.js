const mongoose = require("mongoose");
const User = require("../models/User");
const Friendship = require("../models/Friendship");

const FIELDS = "name fullName username email avatar";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sameId = (a, b) => String(a) === String(b);

const findBetween = (a, b) =>
  Friendship.findOne({
    $or: [
      { requester: a, recipient: b },
      { requester: b, recipient: a },
    ],
  });

// GET /api/contacts  -> accepted friends
const getContacts = async (req, res) => {
  try {
    const me = req.user._id;

    const rows = await Friendship.find({
      status: "accepted",
      $or: [{ requester: me }, { recipient: me }],
    })
      .populate("requester", FIELDS)
      .populate("recipient", FIELDS);

    const contacts = rows
      .filter((r) => r.requester && r.recipient)
      .map((r) => (sameId(r.requester._id, me) ? r.recipient : r.requester));

    res.json({ success: true, contacts });
  } catch (error) {
    console.error("getContacts error:", error);
    res.status(500).json({ message: "Failed to load contacts" });
  }
};

// GET /api/contacts/requests  -> incoming pending requests
const getRequests = async (req, res) => {
  try {
    const rows = await Friendship.find({
      recipient: req.user._id,
      status: "pending",
    })
      .populate("requester", FIELDS)
      .sort({ createdAt: -1 });

    const requests = rows
      .filter((r) => r.requester)
      .map((r) => ({ _id: r._id, from: r.requester, createdAt: r.createdAt }));

    res.json({ success: true, requests });
  } catch (error) {
    console.error("getRequests error:", error);
    res.status(500).json({ message: "Failed to load requests" });
  }
};

// GET /api/contacts/search?q=
const searchUsers = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json({ success: true, users: [] });

    const rx = new RegExp(escapeRegex(q), "i");
    const me = req.user._id;

    const users = await User.find({
      _id: { $ne: me },
      $or: [
        { name: rx },
        { fullName: rx },
        { username: rx },
        { email: rx },
        { phone: rx },
      ],
    })
      .select(FIELDS)
      .limit(20)
      .lean();

    const ids = users.map((u) => u._id);
    const links = await Friendship.find({
      $or: [
        { requester: me, recipient: { $in: ids } },
        { requester: { $in: ids }, recipient: me },
      ],
    }).lean();

    const result = users.map((u) => {
      const link = links.find(
        (l) => sameId(l.requester, u._id) || sameId(l.recipient, u._id)
      );
      let relation = "none";
      if (link?.status === "accepted") relation = "friend";
      else if (link?.status === "pending") {
        relation = sameId(link.requester, me) ? "sent" : "received";
      }
      return { ...u, relation };
    });

    res.json({ success: true, users: result });
  } catch (error) {
    console.error("searchUsers error:", error);
    res.status(500).json({ message: "Search failed" });
  }
};

// POST /api/contacts/request/:id
const sendRequest = async (req, res) => {
  try {
    const me = req.user._id;
    const { id } = req.params;

    if (!isValidId(id)) return res.status(400).json({ message: "Invalid user id" });
    if (sameId(id, me)) {
      return res.status(400).json({ message: "You cannot add yourself" });
    }

    const target = await User.findById(id).select("_id");
    if (!target) return res.status(404).json({ message: "User not found" });

    const existing = await findBetween(me, id);

    if (existing) {
      if (existing.status === "accepted") {
        return res.status(409).json({ message: "You are already friends" });
      }
      if (existing.status === "blocked") {
        return res.status(403).json({ message: "You cannot send a request to this user" });
      }
      if (existing.status === "pending") {
        if (sameId(existing.requester, me)) {
          return res.status(409).json({ message: "Request already sent" });
        }
        // They already asked you: accept it
        existing.status = "accepted";
        await existing.save();
        return res.json({ success: true, message: "You are now friends", friendship: existing });
      }
      // declined earlier: allow a fresh request from me
      existing.requester = me;
      existing.recipient = id;
      existing.status = "pending";
      await existing.save();
      return res.status(201).json({ success: true, message: "Request sent", friendship: existing });
    }

    const friendship = await Friendship.create({ requester: me, recipient: id });
    res.status(201).json({ success: true, message: "Request sent", friendship });
  } catch (error) {
    console.error("sendRequest error:", error);
    res.status(500).json({ message: "Failed to send request" });
  }
};

// POST /api/contacts/accept/:requestId
const acceptRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.requestId)) {
      return res.status(400).json({ message: "Invalid request id" });
    }

    const friendship = await Friendship.findOne({
      _id: req.params.requestId,
      recipient: req.user._id,
      status: "pending",
    });

    if (!friendship) return res.status(404).json({ message: "Request not found" });

    friendship.status = "accepted";
    await friendship.save();

    res.json({ success: true, message: "Friend request accepted" });
  } catch (error) {
    console.error("acceptRequest error:", error);
    res.status(500).json({ message: "Failed to accept request" });
  }
};

// POST /api/contacts/decline/:requestId
const declineRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.requestId)) {
      return res.status(400).json({ message: "Invalid request id" });
    }

    const friendship = await Friendship.findOne({
      _id: req.params.requestId,
      recipient: req.user._id,
      status: "pending",
    });

    if (!friendship) return res.status(404).json({ message: "Request not found" });

    friendship.status = "declined";
    await friendship.save();

    res.json({ success: true, message: "Friend request declined" });
  } catch (error) {
    console.error("declineRequest error:", error);
    res.status(500).json({ message: "Failed to decline request" });
  }
};

// DELETE /api/contacts/:id  (remove a friend by user id)
const removeContact = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const link = await findBetween(req.user._id, req.params.id);
    if (!link || link.status !== "accepted") {
      return res.status(404).json({ message: "Contact not found" });
    }

    await link.deleteOne();
    res.json({ success: true, message: "Contact removed" });
  } catch (error) {
    console.error("removeContact error:", error);
    res.status(500).json({ message: "Failed to remove contact" });
  }
};

// POST /api/contacts/block/:id
const blockUser = async (req, res) => {
  try {
    const me = req.user._id;
    const { id } = req.params;

    if (!isValidId(id)) return res.status(400).json({ message: "Invalid user id" });
    if (sameId(id, me)) return res.status(400).json({ message: "You cannot block yourself" });

    const existing = await findBetween(me, id);

    if (existing?.status === "blocked" && !sameId(existing.requester, me)) {
      return res.status(409).json({ message: "This action is not available" });
    }

    if (existing) {
      existing.requester = me;
      existing.recipient = id;
      existing.status = "blocked";
      await existing.save();
    } else {
      await Friendship.create({ requester: me, recipient: id, status: "blocked" });
    }

    res.json({ success: true, message: "User blocked" });
  } catch (error) {
    console.error("blockUser error:", error);
    res.status(500).json({ message: "Failed to block user" });
  }
};

module.exports = {
  getContacts,
  getRequests,
  searchUsers,
  sendRequest,
  acceptRequest,
  declineRequest,
  removeContact,
  blockUser,
};