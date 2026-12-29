const API_URL =
  (import.meta.env.VITE_API_URL || "http://localhost:5000")
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "") + "/api";

const TOKEN_KEY = "conexa_token";
const USER_KEY = "conexa_user";

// The main app's login comes first, then the Groups login.
const TOKEN_KEYS = ["token", "accessToken", "conexaToken", TOKEN_KEY];

export const getToken = () => {
  for (const key of TOKEN_KEYS) {
    const value = localStorage.getItem(key);
    if (value) return value.replace(/^"|"$/g, "");
  }
  return null;
};

export const getUser = () => {
  try {
    const storedUser = localStorage.getItem(USER_KEY);

    // Use the saved user only if it belongs to the current token.
    const sameLogin = localStorage.getItem(TOKEN_KEY) === getToken();

    return storedUser && sameLogin ? JSON.parse(storedUser) : null;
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

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw Object.assign(
      new Error(data.message || `Request failed: ${response.status}`),
      { status: response.status }
    );
  }

  return data;
}