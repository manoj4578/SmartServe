import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * ProtectedRoute
 * - Redirects unauthenticated users to /login (preserving intended destination).
 * - Optionally restricts to specific roles via `allowedRoles` prop.
 * - Pending providers CAN access /dashboard — they see their pending status there.
 *   Only lock them out of action-specific routes (bookings, jobs, etc.) via allowedRoles.
 */
export const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  // Wait for session to hydrate from localStorage / /me endpoint
  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <p>Checking authentication…</p>
      </div>
    );
  }

  // Not logged in → send to login, preserve intended destination
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role restriction (optional) — e.g. allowedRoles={['admin']}
  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return (
      <div className="error-card-container">
        <div className="error-card">
          <h2>Access Denied</h2>
          <p>
            Your account role (<strong>{role}</strong>) does not have permission to view this page.
          </p>
          <Navigate to="/dashboard" replace />
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
