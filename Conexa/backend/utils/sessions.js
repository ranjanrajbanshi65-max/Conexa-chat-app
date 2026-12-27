const crypto = require("crypto");
const mongoose = require("mongoose");

const Session = mongoose.models.ConexaSession || mongoose.model("ConexaSession", new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    hash: { type: String, required: true, unique: true },
    device: String,
    revoked: { type: Boolean, default: false },
    trusted: { type: Boolean, default: false },
    lastSeen: Date,
  },
  { timestamps: true }
));

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Records this login. Returns false if the user ended it.
const track = async (req, token, userId) => {
  try {
    const session = await Session.findOneAndUpdate(
      { hash: hashToken(token) },
      { $set: { lastSeen: new Date() }, $setOnInsert: { user: userId, device: String(req.headers["user-agent"] || "Unknown").slice(0, 200) } },
      { upsert: true, new: true }
    );
    return !session.revoked;
  } catch (error) {
    if (error.code === 11000) return true; // two first requests at once
    throw error;
  }
};

module.exports = { Session, track, hashToken };