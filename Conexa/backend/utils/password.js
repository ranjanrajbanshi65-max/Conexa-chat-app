const bcrypt = require("bcryptjs");

// ============================================================
// PASSWORD CONFIGURATION
// ============================================================

const SALT_ROUNDS = 12;

// ============================================================
// HASH PASSWORD
// ============================================================

const hashPassword = async (password) => {
  if (!password || typeof password !== "string") {
    throw new Error("Password is required");
  }

  return bcrypt.hash(password, SALT_ROUNDS);
};

// ============================================================
// COMPARE PASSWORD
// ============================================================

const comparePassword = async (
  plainPassword,
  hashedPassword
) => {
  if (!plainPassword || !hashedPassword) {
    return false;
  }

  return bcrypt.compare(
    plainPassword,
    hashedPassword
  );
};

module.exports = {
  hashPassword,
  comparePassword,
};