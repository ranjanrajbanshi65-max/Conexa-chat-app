import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "../services/authService";

// ============================================================
// CONTEXT
// ============================================================

const AuthContext = createContext(null);

// ============================================================
// PROVIDER
// ============================================================

export const AuthProvider = ({ children }) => {
  // ----------------------------------------------------------
  // STATE
  // ----------------------------------------------------------

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // ==========================================================
  // LOAD CURRENT USER
  // ==========================================================

  const loadCurrentUser = useCallback(async () => {
    try {
      setLoading(true);
      setAuthError(null);

      const response = await getCurrentUser();

      if (response?.user) {
        setUser(response.user);
      } else {
        setUser(null);
      }
    } catch (error) {
      // ------------------------------------------------------
      // 401 = user is not authenticated
      // ------------------------------------------------------

      if (error?.status === 401) {
        setUser(null);
        return;
      }

      console.error("Load current user error:", error);

      setUser(null);
      setAuthError(
        error?.message || "Unable to load the current user."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ==========================================================
  // INITIAL AUTH CHECK
  // ==========================================================

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        await loadCurrentUser();
      } catch (error) {
        if (mounted) {
          console.error("Authentication initialization error:", error);
        }
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
    };
  }, [loadCurrentUser]);

  // ==========================================================
  // LOGIN
  // ==========================================================

  const login = useCallback(async ({ email, password }) => {
    try {
      setAuthError(null);

      const response = await loginUser({
        email,
        password,
      });

      if (!response?.user) {
        throw new Error(
          "Login succeeded but user information was not returned."
        );
      }

      setUser(response.user);

      return response;
    } catch (error) {
      const message =
        error?.message || "Login failed. Please try again.";

      setAuthError(message);

      throw error;
    }
  }, []);

  // ==========================================================
  // REGISTER
  // ==========================================================

  const register = useCallback(
    async ({ name, username, email, password }) => {
      try {
        setAuthError(null);

        const response = await registerUser({
          name,
          username,
          email,
          password,
        });

        if (!response?.user) {
          throw new Error(
            "Registration succeeded but user information was not returned."
          );
        }

        setUser(response.user);

        return response;
      } catch (error) {
        const message =
          error?.message ||
          "Registration failed. Please try again.";

        setAuthError(message);

        throw error;
      }
    },
    []
  );

  // ==========================================================
  // LOGOUT
  // ==========================================================

  const logout = useCallback(async () => {
    try {
      setAuthError(null);

      await logoutUser();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUser(null);
    }
  }, []);

  // ==========================================================
  // REFRESH CURRENT USER
  // ==========================================================

  const refreshUser = useCallback(async () => {
    try {
      setAuthError(null);

      const response = await getCurrentUser();

      if (response?.user) {
        setUser(response.user);

        return response.user;
      }

      setUser(null);

      return null;
    } catch (error) {
      if (error?.status === 401) {
        setUser(null);
        return null;
      }

      console.error("Refresh user error:", error);

      setUser(null);

      return null;
    }
  }, []);

  // ==========================================================
  // AUTHENTICATION STATE
  // ==========================================================

  const isAuthenticated = Boolean(user);

  // ==========================================================
  // CONTEXT VALUE
  // ==========================================================

  const value = useMemo(
    () => ({
      // User
      user,

      // State
      loading,
      isAuthenticated,
      authError,

      // Authentication actions
      login,
      register,
      logout,

      // User actions
      refreshUser,
      loadCurrentUser,
    }),
    [
      user,
      loading,
      isAuthenticated,
      authError,
      login,
      register,
      logout,
      refreshUser,
      loadCurrentUser,
    ]
  );

  // ==========================================================
  // PROVIDER
  // ==========================================================

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// ============================================================
// USE AUTH HOOK
// ============================================================

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (context === null) {
    throw new Error(
      "useAuth must be used inside an AuthProvider."
    );
  }

  return context;
};