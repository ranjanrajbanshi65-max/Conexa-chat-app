const jwt = require("jsonwebtoken");

// ============================================================
// GENERATE JWT
// ============================================================

const generateToken = (user) => {
  if (!user || !user._id) {
    throw new Error(
      "Cannot generate token without a user"
    );
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error(
      "JWT_SECRET is not configured"
    );
  }

  const expiresIn =
    process.env.JWT_EXPIRES_IN || "7d";

  const payload = {
    userId: user._id.toString(),
    role: user.role || "user",
  };

  return jwt.sign(payload, secret, {
    expiresIn,
  });
};

// ============================================================
// VERIFY JWT
// ============================================================

const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error(
      "JWT_SECRET is not configured"
    );
  }

  return jwt.verify(token, secret);
};

module.exports = {
  generateToken,
  verifyToken,
};