import { io } from "socket.io-client";
import { getToken } from "../../lib/Api.js";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api"
).replace(/\/$/, "");

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  API_URL.replace(/\/api$/i, "")
).replace(/\/$/, "");

export function createGroupSocket() {
  const token = getToken();

  return io(SOCKET_URL, {
    autoConnect: false,

    auth: {
      token,
      accessToken: token,
    },

    withCredentials: true,

    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 20000,
  });
}