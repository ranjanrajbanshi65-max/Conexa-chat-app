const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const TOKEN_KEY = "conexa_token";
const USER_KEY = "conexa_user";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getUser = () => {
  try {
    const token = getToken();
    const storedUser = localStorage.getItem(USER_KEY);

    return token && storedUser ? JSON.parse(storedUser) : null;
  } catch {
    return null;
  }
};

export const setSession = (token, user) => {
  if (!token || !user) {
    throw new Error("Login response did not include a token and user.");
  }

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export async function api(
  path,
  { method = "GET", body, auth = true } = {}
) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  const token = getToken();

  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(
      new Error("Cannot connect to Conexa's backend. Check that it is running."),
      { status: 0 }
    );
  }

   const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed: ${res.status}`);
  return data;}