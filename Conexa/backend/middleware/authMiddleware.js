const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const { track } = require("../utils/sessions");

const deny = (res, code, message) => res.status(code).json({ success: false, message });

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return deny(res, 401, "Authentication required. Please log in.");

    const token = authHeader.slice(7).trim();
    if (!token) return deny(res, 401, "Authentication token is missing.");

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing from backend environment.");
      return deny(res, 500, "Server authentication is not configured.");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.userId || decoded.id || decoded._id || decoded.sub;
    if (!userId || !mongoose.Types.ObjectId.isValid(String(userId))) return deny(res, 401, "Invalid authentication token.");

    const user = await User.findById(userId).select("+passwordChangedAt");
    if (!user) return deny(res, 401, "User account not found.");
    if (user.status && user.status !== "active") return deny(res, 403, "This account is not active.");

    // Password changed or "log out all devices" after this login
    const changed = user.passwordChangedAt;
    if (changed && decoded.iat < Math.floor(changed.getTime() / 1000)) return deny(res, 401, "Please log in again.");

    // This one device was logged out
    if (!(await track(req, token, user._id))) return deny(res, 401, "This device was logged out. Please log in again.");

    req.user = user;
    return next();
  } catch (error) {
    console.error("AUTH MIDDLEWARE ERROR:", error.message);
    if (["TokenExpiredError", "JsonWebTokenError", "NotBeforeError"].includes(error.name))
      return deny(res, 401, "Your session is invalid or expired. Please log in again.");
    return next(error);
  }
};

module.exports = authMiddleware;