// ============================================================
// CONEXA AUTH SERVICE
// ============================================================

// Read Vite environment variable.
const ENV_API_URL = import.meta.env.VITE_API_URL;

// ------------------------------------------------------------
// Normalize API URL
// ------------------------------------------------------------
// This prevents:
// http://localhost:5000
// from becoming the wrong authentication URL.
//
// Final result will always be:
//
// http://localhost:5000/api
// ------------------------------------------------------------

const normalizeApiUrl = (value) => {
  const fallback = "http://localhost:5000/api";

  if (!value || typeof value !== "string") {
    return fallback;
  }

  let url = value.trim();

  // Remove trailing slash(es)
  url = url.replace(/\/+$/, "");

  // Add /api when the environment variable doesn't contain it.
  if (!url.endsWith("/api")) {
    url = `${url}/api`;
  }

  return url;
};

const API_URL = normalizeApiUrl(ENV_API_URL);

// Development diagnostic.
// This will show exactly what frontend is using.
if (import.meta.env.DEV) {
  console.log(
    "CONEXA API URL:",
    API_URL
  );
}

// ============================================================
// TOKEN STORAGE KEYS
// ============================================================

const TOKEN_KEYS = [
  "token",
  "accessToken",
  "conexaToken",
];

// ============================================================
// GET STORED TOKEN
// ============================================================

export const getStoredToken = () => {
  for (const key of TOKEN_KEYS) {
    const token = localStorage.getItem(key);

    if (token) {
      return token;
    }
  }

  return null;
};

// ============================================================
// SAVE TOKEN
// ============================================================

export const setStoredToken = (token) => {
  if (!token) {
    return;
  }

  // Conexa uses one canonical token key.
  localStorage.setItem(
    "token",
    token
  );

  // Remove legacy keys.
  localStorage.removeItem(
    "accessToken"
  );

  localStorage.removeItem(
    "conexaToken"
  );
};

// ============================================================
// CLEAR TOKEN
// ============================================================

export const clearStoredToken = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("accessToken");
  localStorage.removeItem("conexaToken");
};

// ============================================================
// GET STORED USER
// ============================================================

export const getStoredUser = () => {
  try {
    const value =
      localStorage.getItem(
        "conexaUser"
      );

    if (!value) {
      return null;
    }

    return JSON.parse(value);
  } catch (error) {
    console.error(
      "Failed to parse stored Conexa user:",
      error
    );

    localStorage.removeItem(
      "conexaUser"
    );

    return null;
  }
};

// ============================================================
// SAVE USER
// ============================================================

export const setStoredUser = (user) => {
  if (!user) {
    localStorage.removeItem(
      "conexaUser"
    );

    return;
  }

  localStorage.setItem(
    "conexaUser",
    JSON.stringify(user)
  );
};

// ============================================================
// CLEAR USER
// ============================================================

export const clearStoredUser = () => {
  localStorage.removeItem(
    "conexaUser"
  );
};

// ============================================================
// AUTH FETCH
// ============================================================

const authFetch = async (
  endpoint,
  options = {}
) => {
  // ----------------------------------------------------------
  // Make sure endpoint starts with /
  // ----------------------------------------------------------

  const normalizedEndpoint =
    endpoint.startsWith("/")
      ? endpoint
      : `/${endpoint}`;

  // ----------------------------------------------------------
  // Build URL
  // ----------------------------------------------------------

  const url =
    `${API_URL}${normalizedEndpoint}`;

  // ----------------------------------------------------------
  // Authentication token
  // ----------------------------------------------------------

  const token =
    getStoredToken();

  // ----------------------------------------------------------
  // Headers
  // ----------------------------------------------------------

  const headers = {
    Accept: "application/json",

    ...(options.body
      ? {
          "Content-Type":
            "application/json",
        }
      : {}),

    ...(options.headers || {}),
  };

  // ----------------------------------------------------------
  // Add JWT
  // ----------------------------------------------------------

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  // ----------------------------------------------------------
  // Request
  // ----------------------------------------------------------

  const response = await fetch(
    url,
    {
      ...options,
      headers,
      credentials: "include",
    }
  );

  // ----------------------------------------------------------
  // Parse response
  // ----------------------------------------------------------

  let data = {};

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  if (
    contentType.includes(
      "application/json"
    )
  ) {
    try {
      data =
        await response.json();
    } catch {
      data = {};
    }
  } else {
    try {
      const text =
        await response.text();

      data = text
        ? { message: text }
        : {};
    } catch {
      data = {};
    }
  }

  // ----------------------------------------------------------
  // Error handling
  // ----------------------------------------------------------

  if (!response.ok) {
    const error =
      new Error(
        data?.message ||
          data?.error ||
          `Request failed with status ${response.status}`
      );

    error.status =
      response.status;

    error.data = data;

    error.url = url;

    console.error(
      "Conexa API Error:",
      {
        method:
          options.method ||
          "GET",
        url,
        status:
          response.status,
        data,
      }
    );

    throw error;
  }

  return data;
};

// ============================================================
// LOGIN
// ============================================================

export const loginUser = async ({
  email,
  password,
}) => {
  const response =
    await authFetch(
      "/auth/login",
      {
        method: "POST",

        body: JSON.stringify({
          email,
          password,
        }),
      }
    );

  // ----------------------------------------------------------
  // Extract token
  // ----------------------------------------------------------

  const token =
    response?.token ||
    response?.accessToken ||
    response?.data?.token ||
    response?.data?.accessToken ||
    response?.data?.data?.token ||
    response?.data?.data?.accessToken ||
    null;

  // ----------------------------------------------------------
  // Extract user
  // ----------------------------------------------------------

  const user =
    response?.user ||
    response?.data?.user ||
    response?.data?.data?.user ||
    null;

  // ----------------------------------------------------------
  // Store authentication
  // ----------------------------------------------------------

  if (token) {
    setStoredToken(token);
  }

  if (user) {
    setStoredUser(user);
  }

  return {
    ...response,
    token,
    user,
  };
};

// ============================================================
// REGISTER
// ============================================================

export const registerUser = async ({
  name,
  username,
  email,
  password,
}) => {
  const response =
    await authFetch(
      "/auth/register",
      {
        method: "POST",

        body: JSON.stringify({
          name,
          username,
          email,
          password,
        }),
      }
    );

  // ----------------------------------------------------------
  // Extract token
  // ----------------------------------------------------------

  const token =
    response?.token ||
    response?.accessToken ||
    response?.data?.token ||
    response?.data?.accessToken ||
    response?.data?.data?.token ||
    response?.data?.data?.accessToken ||
    null;

  // ----------------------------------------------------------
  // Extract user
  // ----------------------------------------------------------

  const user =
    response?.user ||
    response?.data?.user ||
    response?.data?.data?.user ||
    null;

  // ----------------------------------------------------------
  // Store authentication
  // ----------------------------------------------------------

  if (token) {
    setStoredToken(token);
  }

  if (user) {
    setStoredUser(user);
  }

  return {
    ...response,
    token,
    user,
  };
};

// ============================================================
// GET CURRENT USER
// ============================================================

export const getCurrentUser =
  async () => {
    const token =
      getStoredToken();

    // --------------------------------------------------------
    // No token
    // --------------------------------------------------------

    if (!token) {
      const error =
        new Error(
          "No authentication token"
        );

      error.status = 401;

      throw error;
    }

    // --------------------------------------------------------
    // Request
    // --------------------------------------------------------

    const response =
      await authFetch(
        "/auth/me",
        {
          method: "GET",
        }
      );

    // --------------------------------------------------------
    // Extract user
    // --------------------------------------------------------

    const user =
      response?.user ||
      response?.data?.user ||
      response?.data?.data?.user ||
      null;

    // --------------------------------------------------------
    // Save user
    // --------------------------------------------------------

    if (user) {
      setStoredUser(user);
    }

    return {
      ...response,
      user,
    };
  };

// ============================================================
// REFRESH TOKEN
// ============================================================

export const refreshAuthToken =
  async () => {
    const token =
      getStoredToken();

    if (!token) {
      const error =
        new Error(
          "No authentication token"
        );

      error.status = 401;

      throw error;
    }

    const response =
      await authFetch(
        "/auth/refresh",
        {
          method: "POST",
        }
      );

    const newToken =
      response?.token ||
      response?.accessToken ||
      response?.data?.token ||
      response?.data?.accessToken ||
      response?.data?.data?.token ||
      response?.data?.data?.accessToken ||
      null;

    if (newToken) {
      setStoredToken(
        newToken
      );
    }

    return {
      ...response,
      token:
        newToken || token,
    };
  };

// ============================================================
// LOGOUT
// ============================================================

export const logoutUser =
  async () => {
    try {
      const token =
        getStoredToken();

      // If there is no token, there is
      // nothing to tell the backend.
      if (!token) {
        return {
          success: true,
          message:
            "Already logged out.",
        };
      }

      return await authFetch(
        "/auth/logout",
        {
          method: "POST",
        }
      );
    } catch (error) {
      // Always clear local authentication
      // even when backend logout fails.
      console.error(
        "Conexa logout error:",
        error
      );

      throw error;
    } finally {
      clearStoredToken();
      clearStoredUser();
    }
  };

// ============================================================
// AUTH CHECK
// ============================================================

export const isLoggedIn = () => {
  return Boolean(
    getStoredToken()
  );
};

// ============================================================
// CLEAR ALL AUTH DATA
// ============================================================

export const clearAuthData = () => {
  clearStoredToken();
  clearStoredUser();
};

// ============================================================
// DEFAULT EXPORT
// ============================================================

export default {
  loginUser,
  registerUser,
  getCurrentUser,
  refreshAuthToken,
  logoutUser,

  getStoredToken,
  setStoredToken,
  clearStoredToken,

  getStoredUser,
  setStoredUser,
  clearStoredUser,

  clearAuthData,
  isLoggedIn,
};