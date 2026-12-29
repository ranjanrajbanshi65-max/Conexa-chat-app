const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/groupMessageController");

const router = express.Router();

// Same login check as the group routes.
router.use(authMiddleware);

router.get("/:groupId", controller.listMessages);
router.get("/:groupId/pinned", controller.listPinned);
router.post("/:groupId", controller.sendMessage);

router.patch("/message/:messageId", controller.editMessage);
router.put("/message/:messageId/reaction", controller.react);
router.patch("/message/:messageId/pin", controller.pin);
router.delete("/message/:messageId", controller.deleteMessage);

module.exports = router;