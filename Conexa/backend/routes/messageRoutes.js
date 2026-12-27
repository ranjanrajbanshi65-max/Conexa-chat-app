const express = require("express");

const router = express.Router();

const {
  getConversations,
  getOrCreateDirectConversation,
  getMessages,
  sendMessage,
  editMessage,
  deleteMessageForEveryone,
  deleteMessageForMe,
  markConversationRead,
  toggleReaction,
} = require("../controllers/messageController");

const authModule = require("../middleware/authMiddleware");

const authMiddleware =
  typeof authModule === "function"
    ? authModule
    : authModule.protect ||
      authModule.authMiddleware ||
      authModule.authenticate;

if (typeof authMiddleware !== "function") {
  throw new Error(
    "Conexa messageRoutes: auth middleware is not a valid function."
  );
}

// ============================================================
// CONVERSATIONS
// ============================================================

// Get all conversations
// GET /api/messages/conversations
router.get(
  "/conversations",
  authMiddleware,
  getConversations
);

// Create/get direct conversation
// POST /api/messages/conversations/direct
router.post(
  "/conversations/direct",
  authMiddleware,
  getOrCreateDirectConversation
);

// Compatibility route.
// This prevents older frontend code from receiving 404.
// POST /api/messages/conversations
router.post(
  "/conversations",
  authMiddleware,
  getOrCreateDirectConversation
);

// ============================================================
// MESSAGES
// ============================================================

// Get messages for a conversation
// GET /api/messages/conversations/:conversationId
router.get(
  "/conversations/:conversationId",
  authMiddleware,
  getMessages
);

// Mark conversation as read
// POST /api/messages/conversations/:conversationId/read
router.post(
  "/conversations/:conversationId/read",
  authMiddleware,
  markConversationRead
);

// Send message
// POST /api/messages
router.post(
  "/",
  authMiddleware,
  sendMessage
);

// Edit message
// PATCH /api/messages/:messageId
router.patch(
  "/:messageId",
  authMiddleware,
  editMessage
);

// Delete for everyone
// DELETE /api/messages/:messageId/everyone
router.delete(
  "/:messageId/everyone",
  authMiddleware,
  deleteMessageForEveryone
);

// Delete for me
// DELETE /api/messages/:messageId/me
router.delete(
  "/:messageId/me",
  authMiddleware,
  deleteMessageForMe
);

// Reaction
// POST /api/messages/:messageId/reaction
router.post(
  "/:messageId/reaction",
  authMiddleware,
  toggleReaction
);

module.exports = router;