// VITE_API_URL should be http://localhost:5000 (an ending /api is also handled)
const BASE = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/api\/?$/, "")}/api`;

const getToken = () =>
  localStorage.getItem("token") ||
  localStorage.getItem("accessToken") ||
  localStorage.getItem("conexaToken") ||
  "";

async function request(path, { method = "GET", body } = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

const c = (id) => `/conversations/${id}`;

export const getDetails = (id) => request(`${c(id)}/details`);
export const getMedia = (id, page = 1) => request(`${c(id)}/media?page=${page}`);
export const getFiles = (id, page = 1) => request(`${c(id)}/files?page=${page}`);
export const getLinks = (id, page = 1) => request(`${c(id)}/links?page=${page}`);
export const getPinned = (id) => request(`${c(id)}/pinned`);
export const searchMessages = (id, q, page = 1) =>
  request(`${c(id)}/search?q=${encodeURIComponent(q)}&page=${page}`);

export const pinMessage = (id, messageId) => request(`${c(id)}/messages/${messageId}/pin`, { method: "POST" });
export const unpinMessage = (id, messageId) => request(`${c(id)}/messages/${messageId}/pin`, { method: "DELETE" });

export const muteConversation = (id, duration) =>
  request(`${c(id)}/settings`, { method: "PATCH", body: { muted: true, duration } });
export const unmuteConversation = (id) =>
  request(`${c(id)}/settings`, { method: "PATCH", body: { muted: false } });
export const setArchived = (id, archived) =>
  request(`${c(id)}/settings`, { method: "PATCH", body: { archived } });

export const markUnread = (id) => request(`${c(id)}/mark-unread`, { method: "POST" });
export const clearChat = (id) => request(`${c(id)}/clear`, { method: "POST" });
export const deleteConversation = (id) => request(`${c(id)}/delete`, { method: "POST" });