const mongoose = require("mongoose");
const User = require("../models/User");
const Friendship = require("../models/Friendship");

const ACTIVE_DAYS = 30;
const MAX_DISTANCE_M = 3000 * 1000;
const NEARBY_M = 50 * 1000;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const fail = (res, label, error) => {
  console.error(`${label} error:`, error);
  res.status(500).json({ message: "Something went wrong" });
};

const getSettings = (req, res) => {
  res.json({ success: true, enabled: Boolean(req.user.discovery?.enabled) });
};

const updateSettings = async (req, res) => {
  try {
    const { enabled } = req.body || {};
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ message: "enabled must be true or false" });
    }

    const update = { $set: { "discovery.enabled": enabled } };
    if (!enabled) update.$unset = { "discovery.location": 1 };

    await User.updateOne({ _id: req.user._id }, update);
    res.json({ success: true, enabled });
  } catch (error) {
    fail(res, "updateSettings", error);
  }
};

const updateLocation = async (req, res) => {
  try {
    const { latitude, longitude } = req.body || {};
    const valid =
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180;

    if (!valid) return res.status(400).json({ message: "Invalid location" });
    if (!req.user.discovery?.enabled) {
      return res.status(403).json({ message: "Turn on friend suggestions first" });
    }

    const round = (n) => Math.round(n * 10) / 10; // ~11 km, privacy ke liye

    await User.updateOne(
      { _id: req.user._id },
      {
        $set: {
          "discovery.location": {
            type: "Point",
            coordinates: [round(longitude), round(latitude)],
          },
          "discovery.updatedAt": new Date(),
        },
      }
    );
    res.json({ success: true });
  } catch (error) {
    fail(res, "updateLocation", error);
  }
};

const getSuggestions = async (req, res) => {
  try {
    const me = req.user._id;
    const self = await User.findById(me).select(
      "discovery.enabled +discovery.location.type +discovery.location.coordinates +discovery.hidden"
    );

    if (!self?.discovery?.enabled) {
      return res.json({ success: true, enabled: false, users: [] });
    }

    const coordinates = self.discovery.location?.coordinates;
    if (!coordinates?.length) {
      return res.json({ success: true, enabled: true, needsLocation: true, users: [] });
    }

    const links = await Friendship.find({
      $or: [{ requester: me }, { recipient: me }],
    }).lean();

    const excluded = [me, ...(self.discovery.hidden || [])];
    const sent = new Set();

    for (const link of links) {
      const iSent = String(link.requester) === String(me);
      const other = iSent ? link.recipient : link.requester;
      if (iSent && link.status === "pending") sent.add(String(other));
      else excluded.push(other);
    }

    const since = new Date(Date.now() - ACTIVE_DAYS * 24 * 60 * 60 * 1000);

    const rows = await User.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates },
          key: "discovery.location",
          distanceField: "distance",
          maxDistance: MAX_DISTANCE_M,
          spherical: true,
          query: {
            _id: { $nin: excluded },
            status: "active",
            "discovery.enabled": true,
            "privacy.profileVisibility": { $ne: "private" },
            $or: [
              { online: true },
              { lastSeen: { $gte: since } },
              { lastLoginAt: { $gte: since } },
              { "discovery.updatedAt": { $gte: since } },
            ],
          },
        },
      },
      { $limit: 20 },
      { $project: { name: 1, username: 1, avatar: 1, distance: 1 } },
    ]);

    const users = rows.map(({ distance, ...u }) => ({
      ...u,
      label: distance <= NEARBY_M ? "Nearby" : "Region",
      relation: sent.has(String(u._id)) ? "sent" : "none",
    }));

    res.json({ success: true, enabled: true, users });
  } catch (error) {
    fail(res, "getSuggestions", error);
  }
};

const hideSuggestion = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    await User.updateOne(
      { _id: req.user._id },
      { $addToSet: { "discovery.hidden": req.params.id } }
    );
    res.json({ success: true });
  } catch (error) {
    fail(res, "hideSuggestion", error);
  }
};

const cancelRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const result = await Friendship.deleteOne({
      requester: req.user._id,
      recipient: req.params.id,
      status: "pending",
    });
    if (!result.deletedCount) {
      return res.status(404).json({ message: "Request not found" });
    }
    res.json({ success: true });
  } catch (error) {
    fail(res, "cancelRequest", error);
  }
};

module.exports = {
  getSettings,
  updateSettings,
  updateLocation,
  getSuggestions,
  hideSuggestion,
  cancelRequest,
};