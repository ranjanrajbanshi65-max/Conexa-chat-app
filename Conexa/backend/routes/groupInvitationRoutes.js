const express = require("express");
const controller = require("../controllers/groupInvitationController");

const router = express.Router();

// Temporary local-development guest mode.
// No login token required.
router.get("/preview/:token", controller.preview);
router.post("/group/:groupId", controller.create);
router.post("/accept/:token", controller.accept);
router.post("/reject/:token", controller.reject);
router.get("/pending", controller.pending);

module.exports = router;