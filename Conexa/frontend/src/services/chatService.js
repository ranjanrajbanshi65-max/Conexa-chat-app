// src/services/chatService.js
// Talks to the backend routes defined in routes/messageRoutes.js
// Base path on the server: /api/messages

const RAW_API = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");
const API_URL = `${RAW_API}/api`;

function getToken() {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("conexaToken") ||
    ""
  );
}

async function request(path, options = {}) {
  const token = getToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error(`[chatService] ${options.method || "GET"} ${path} ->`, response.status, data);
    const error = new Error(
      data?.message || data?.error || `Request failed: ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

// The backend may return an array directly or wrap it in an object.
// This pulls the array out whichever way it comes.
function pickArray(data, keys) {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function pickObject(data, keys) {
  for (const key of keys) {
    if (data?.[key] && typeof data[key] === "object") return data[key];
  }
  return data?.data || data;
}

// ============================================================
// CONVERSATIONS
// ============================================================

// GET /api/messages/conversations
export async function getConversations() {
  const data = await request("/messages/conversations");
  return pickArray(data, ["conversations", "chats"]);
}

// POST /api/messages/conversations/direct
export async function getOrCreateDirectConversation(userId) {
  const data = await request("/messages/conversations/direct", {
    method: "POST",
    body: JSON.stringify({ userId, participantId: userId, recipientId: userId }),
  });
  return pickObject(data, ["conversation", "chat"]);
}

// ============================================================
// MESSAGES
// ============================================================

// GET /api/messages/conversations/:conversationId
export async function getMessages(conversationId) {
  const data = await request(`/messages/conversations/${conversationId}`);
  return pickArray(data, ["messages"]);
}

// POST /api/messages/conversations/:conversationId/read
export async function markConversationRead(conversationId) {
  return request(`/messages/conversations/${conversationId}/read`, {
    method: "POST",
  });
}

// POST /api/messages
export async function sendMessage({ conversationId, text, type = "text", ...rest }) {
  const data = await request("/messages", {
    method: "POST",
    body: JSON.stringify({
      conversationId,
      text,
      content: text,
      type,
      ...rest,
    }),
  });
  return pickObject(data, ["message"]);
}

// PATCH /api/messages/:messageId
export async function editMessage(messageId, text) {
  const data = await request(`/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify({ text, content: text }),
  });
  return pickObject(data, ["message"]);
}

// DELETE /api/messages/:messageId/everyone
export async function deleteMessageForEveryone(messageId) {
  return request(`/messages/${messageId}/everyone`, { method: "DELETE" });
}

// DELETE /api/messages/:messageId/me
export async function deleteMessageForMe(messageId) {
  return request(`/messages/${messageId}/me`, { method: "DELETE" });
}

// POST /api/messages/:messageId/reaction
export async function toggleReaction(messageId, emoji) {
  const data = await request(`/messages/${messageId}/reaction`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });
  return pickObject(data, ["message"]);
}

const chatService = {
  getConversations,
  getOrCreateDirectConversation,
  getMessages,
  markConversationRead,
  sendMessage,
  editMessage,
  deleteMessageForEveryone,
  deleteMessageForMe,
  toggleReaction,
};

export default chatService;