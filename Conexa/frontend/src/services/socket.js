import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

let socket = null;

const getToken = () => {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("conexaToken") ||
    ""
  );
};

export const connectSocket = () => {
  const token = getToken();

  if (!token) {
    console.warn("⚠️ Socket: no authentication token found.");
    return null;
  }

  // Prevent multiple socket connections.
  if (socket?.connected) {
    return socket;
  }

  // Clean up an old disconnected socket.
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: {
      token,
    },

    // Start with polling, then upgrade to websocket.
    transports: ["polling", "websocket"],

    upgrade: true,

    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,

    timeout: 10000,

    withCredentials: true,
  });

  socket.on("connect", () => {
    console.log("🟢 Conexa Socket connected:", socket.id);
  });

  socket.on("connect_error", (error) => {
    console.error("🔴 Conexa Socket connection error:", error.message);
  });

  socket.on("disconnect", (reason) => {
    console.warn("🟡 Conexa Socket disconnected:", reason);
  });

  socket.io.on("reconnect_attempt", (attempt) => {
    console.log(`🔄 Conexa Socket reconnect attempt: ${attempt}`);
  });

  socket.io.on("reconnect", (attempt) => {
    console.log(`🟢 Conexa Socket reconnected after ${attempt} attempt(s)`);
  });

  socket.io.on("reconnect_error", (error) => {
    console.error("🔴 Conexa Socket reconnect error:", error.message);
  });

  socket.io.on("reconnect_failed", () => {
    console.error("🔴 Conexa Socket reconnect failed.");
  });

  return socket;
};

export const getSocket = () => {
  if (!socket) {
    return connectSocket();
  }

  return socket;
};

export const disconnectSocket = () => {
  if (!socket) return;

  socket.removeAllListeners();
  socket.disconnect();
  socket = null;

  console.log("⚪ Conexa Socket disconnected manually.");
};

export const emitSocket = (event, data) => {
  const currentSocket = getSocket();

  if (!currentSocket) {
    console.warn(`⚠️ Cannot emit "${event}": socket unavailable.`);
    return;
  }

  if (!currentSocket.connected) {
    console.warn(`⚠️ Socket not connected. Event "${event}" was not emitted.`);
    return;
  }

  currentSocket.emit(event, data);
};

export const onSocket = (event, callback) => {
  const currentSocket = getSocket();

  if (!currentSocket) return () => {};

  currentSocket.on(event, callback);

  return () => {
    currentSocket.off(event, callback);
  };
};

export default getSocket;