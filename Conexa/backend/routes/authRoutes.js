const express = require("express");

const {
  register,
  login,
  logout,
  getCurrentUser,
  refreshToken,
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// ============================================================
// PUBLIC AUTH ROUTES
// ============================================================

// ------------------------------------------------------------
// REGISTER
// POST /api/auth/register
// ------------------------------------------------------------

router.post("/register", register);

// ------------------------------------------------------------
// LOGIN
// POST /api/auth/login
// ------------------------------------------------------------

router.post("/login", login);

// ============================================================
// PROTECTED AUTH ROUTES
// ============================================================

// ------------------------------------------------------------
// CURRENT USER
// GET /api/auth/me
// ------------------------------------------------------------

router.get(
  "/me",
  authMiddleware,
  getCurrentUser
);

// ------------------------------------------------------------
// REFRESH TOKEN
// POST /api/auth/refresh
// ------------------------------------------------------------

router.post(
  "/refresh",
  authMiddleware,
  refreshToken
);

// ------------------------------------------------------------
// LOGOUT
// POST /api/auth/logout
// ------------------------------------------------------------

router.post(
  "/logout",
  authMiddleware,
  logout
);

// ============================================================
// EXPORT ROUTER
// ============================================================

module.exports = router;