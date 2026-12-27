const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const GUEST_ID_KEY = "conexa_guest_id";

const looksLikeJwt = (value) =>
  typeof value === "string" &&
  /^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(value);

/**
 * Keep one stable guest identity for this browser.
 * The backend validates this ID and creates the matching guest user.
 */
export function getGuestId() {
  let guestId = localStorage.getItem(GUEST_ID_KEY);

  if (!guestId || !/^[a-fA-F0-9]{24}$/.test(guestId)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));

    guestId = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");

    localStorage.setItem(GUEST_ID_KEY, guestId);
  }

  return guestId;
}

/**
 * Find a JWT saved by the existing login system.
 * This keeps the helper compatible with the app's current token storage.
 */
export function getToken() {
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key) continue;

      const raw = store.getItem(key);
      if (!raw) continue;

      if (looksLikeJwt(raw)) return raw;

      try {
        const parsed = JSON.parse(raw);

        if (looksLikeJwt(parsed)) return parsed;

        const token =
          parsed?.token ||
          parsed?.accessToken ||
          parsed?.state?.token;

        if (looksLikeJwt(token)) return token;
      } catch {
        // Ignore values that are not JSON.
      }
    }
  }

  return null;
}

export const displayName = (user) => {
  if (!user) return "Me";

  const fullName = [user.firstName, user.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    user.name ||
    user.fullName ||
    user.username ||
    fullName ||
    (user.email ? user.email.split("@")[0] : "Me")
  );
};

/**
 * Group API helper.
 * Always sends the persistent guest ID.
 * Sends the existing JWT only when auth is enabled.
 */
export async function api(
  path,
  { method = "GET", body, auth = true } = {}
) {
  const headers = {
    "Content-Type": "application/json",
    "x-guest-id": getGuestId(),
  };

  const token = auth ? getToken() : null;

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(
      `${API_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`,
      {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }
    );
  } catch {
    throw Object.assign(
      new Error("Cannot reach the server. Is the backend running?"),
      { status: 0 }
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw Object.assign(
      new Error(data.message || "Something went wrong."),
      { status: response.status }
    );
  }

  return data;
}