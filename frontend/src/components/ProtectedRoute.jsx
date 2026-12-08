import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1: React protected route.
// Guards authenticated pages and enforces role-based access on the client side.
// (Backend authGuard and authorize middleware enforce security independently.)
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="container">
        <div className="alert alert-error">
          <h2>Access Denied</h2>
          <p>
            Your account role (<strong>{user?.role}</strong>) does not have permission to view this page.
            Required role: <strong>{allowedRoles.join(' or ')}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
