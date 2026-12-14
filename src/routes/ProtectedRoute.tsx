import { Navigate, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { useAuth } from "../context/AuthContext";
import LoaderCard from "../components/common/LoaderCard";

/**
 * Wrap any route element with this to require login. While the stored
 * token is still being checked on app start, shows a spinner (avoids a
 * flash of the login screen for already-logged-in users on refresh).
 */
const ProtectedRoute = ({ children }: { children: ReactElement }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-overlay loading-fullscreen is-active" role="status">
        <LoaderCard label="Loading" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
};

export default ProtectedRoute;
