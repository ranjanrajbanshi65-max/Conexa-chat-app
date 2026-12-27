import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../context/AuthContext";

// ============================================================
// PUBLIC ROUTE
// ============================================================

const PublicRoute = () => {
  const {
    loading,
    isAuthenticated,
  } = useAuth();

  const location =
    useLocation();

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="auth-loading-card">
          <div className="auth-spinner"></div>

          <h2>
            Loading Conexa
          </h2>

          <p>
            Preparing your session...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    const destination =
      location.state?.from ||
      "/dashboard";

    return (
      <Navigate
        to={destination}
        replace
      />
    );
  }

  return <Outlet />;
};

export default PublicRoute;