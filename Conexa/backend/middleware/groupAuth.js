const crypto = require("crypto");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");

module.exports = async function groupAuth(req, res, next) {
  // Guest access is for local development only.
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({
      success: false,
      message: "Guest mode is disabled in production.",
    });
  }

  try {
    let guestId = req.get("x-guest-id");

    if (!guestId || !/^[a-fA-F0-9]{24}$/.test(guestId)) {
      return res.status(400).json({
        success: false,
        message: "A valid x-guest-id header is required.",
      });
    }

    let guest = await User.findById(guestId);

    if (!guest) {
      const suffix = guestId.toLowerCase();
      const randomPassword = crypto.randomBytes(32).toString("hex");
      const hashedPassword = await hashPassword(randomPassword);

      guest = await User.create({
        _id: guestId,
        name: `Guest ${suffix.slice(-6)}`,
        username: `guest_${suffix}`,
        email: `guest_${suffix}@guest.local`,
        password: hashedPassword,
        role: "user",
        status: "active",
        emailVerified: false,
        online: true,
      });
    }

    req.user = guest;
    req.isGuest = true;

    return next();
  } catch (error) {
    console.error("Guest identity error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not initialize guest identity.",
    });
  }
};