
const express = require("express");
const groupAuth = require("../middleware/groupAuth");
const controller = require("../controllers/groupMessageController");

const router = express.Router();

router.use(groupAuth);

router.get("/:groupId", controller.listMessages);
router.post("/:groupId", controller.sendMessage);

router.patch(
  "/message/:messageId",
  controller.editMessage
);

router.delete(
  "/message/:messageId",
  controller.deleteMessage
);

module.exports = router;
