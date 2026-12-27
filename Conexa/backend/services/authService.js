
const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

// ============================================================
// AUTH REQUEST
// ============================================================

const authRequest = async (
  endpoint,
  options = {}
) => {
  try {
    const response = await fetch(
      `${API_URL}${endpoint}`,
      {
        credentials: "include",

        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },

        ...options,
      }
    );

    let data = null;

    try {
      data = await response.json();
    } catch {
      data = null;
    }

    console.log(
      `Conexa API ${options.method || "GET"} ${endpoint}:`,
      response.status,
      data
    );

    // ========================================================
    // HTTP ERROR
    // ========================================================

    if (!response.ok) {
      let message =
        data?.message ||
        data?.error ||
        "Authentication request failed.";

      // Handle validation errors
      if (
        Array.isArray(data?.errors) &&
        data.errors.length > 0
      ) {
        const validationMessages =
          data.errors
            .map((error) => {
              if (typeof error === "string") {
                return error;
              }

              return (
                error.message ||
                error.msg ||
                error.path ||
                ""
              );
            })
            .filter(Boolean);

        if (validationMessages.length > 0) {
          message =
            validationMessages.join(", ");
        }
      }

      const error = new Error(message);

      error.status = response.status;
      error.data = data;

      console.error(
        `Conexa API Error [${response.status}] ${endpoint}:`,
        data
      );

      throw error;
    }

    // ========================================================
    // APPLICATION ERROR
    // ========================================================

    if (data && data.success === false) {
      const error = new Error(
        data.message ||
          data.error ||
          "Authentication request failed."
      );

      error.status = response.status;
      error.data = data;

      console.error(
        `Conexa API Application Error ${endpoint}:`,
        data
      );

      throw error;
    }

    return data;

  } catch (error) {

    // ========================================================
    // NETWORK ERROR
    // ========================================================

    if (
      error instanceof TypeError &&
      error.message === "Failed to fetch"
    ) {
      const networkError = new Error(
        "Cannot connect to the Conexa server. Make sure the backend is running on port 5000."
      );

      networkError.status = 0;
      networkError.data = null;

      console.error(
        "Conexa Network Error:",
        error
      );

      throw networkError;
    }

    throw error;
  }
};

// ============================================================
// REGISTER USER
// ============================================================

export const registerUser = async ({
  name,
  username,
  email,
  password,
}) => {
  return authRequest(
    "/api/auth/register",
    {
      method: "POST",

      body: JSON.stringify({
        name: name?.trim(),
        username: username?.trim(),
        email: email?.trim().toLowerCase(),
        password,
      }),
    }
  );
};

// ============================================================
// LOGIN USER
// ============================================================

export const loginUser = async ({
  email,
  password,
}) => {
  return authRequest(
    "/api/auth/login",
    {
      method: "POST",

      body: JSON.stringify({
        email: email?.trim().toLowerCase(),
        password,
      }),
    }
  );
};

// ============================================================
// GET CURRENT USER
// ============================================================

export const getCurrentUser = async () => {
  return authRequest(
    "/api/auth/me",
    {
      method: "GET",
    }
  );
};

// ============================================================
// REFRESH TOKEN
// ============================================================

export const refreshToken = async () => {
  return authRequest(
    "/api/auth/refresh",
    {
      method: "POST",
    }
  );
};

// ============================================================
// LOGOUT
// ============================================================

export const logoutUser = async () => {
  return authRequest(
    "/api/auth/logout",
    {
      method: "POST",
    }
  );
};

// ============================================================
// DEFAULT EXPORT
// ============================================================

export default {
  registerUser,
  loginUser,
  getCurrentUser,
  refreshToken,
  logoutUser,
};

