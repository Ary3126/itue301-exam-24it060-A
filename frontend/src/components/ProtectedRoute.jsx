import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1: Protected route implementation.
// Checks for a valid token; redirects unauthenticated users to '/'.
// If requiredRole is provided, verifies the logged-in user's role matches.
export default function ProtectedRoute({ children, requiredRole }) {
  const { token, role } = useAuth();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return (
      <div className="container">
        <div className="alert alert-error">
          <h2>Access Denied</h2>
          <p>
            Your role (<strong>{role || 'guest'}</strong>) cannot access this page. Required role:{' '}
            <strong>{requiredRole}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
