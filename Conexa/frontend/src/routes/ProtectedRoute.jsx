import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../context/AuthContext";

// ============================================================
// PROTECTED ROUTE
// ============================================================

const ProtectedRoute = () => {
  const {
    loading,
    isAuthenticated,
  } = useAuth();

  const location =
    useLocation();

  // ----------------------------------------------------------
  // Wait for initial authentication check
  // ----------------------------------------------------------

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="auth-loading-card">
          <div className="auth-spinner"></div>

          <h2>
            Loading Conexa
          </h2>

          <p>
            Checking your session...
          </p>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // Not authenticated
  // ----------------------------------------------------------

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from:
            location.pathname +
            location.search,
        }}
      />
    );
  }

  // ----------------------------------------------------------
  // Authenticated
  // ----------------------------------------------------------

  return <Outlet />;
};

export default ProtectedRoute;