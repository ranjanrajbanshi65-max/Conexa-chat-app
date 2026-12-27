// ============================================================
// CONEXA - DASHBOARD ROUTES
// ============================================================

const express = require("express");

const router = express.Router();

const {
  getDashboard,
} = require("../controllers/dashboardController");

const authMiddleware = require("../middleware/authMiddleware");

// ============================================================
// GET DASHBOARD
// ============================================================

router.get(
  "/",
  authMiddleware,
  getDashboard
);

// ============================================================
// EXPORT
// ============================================================

module.exports = router;