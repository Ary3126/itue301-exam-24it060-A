import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1 & TASK 2: Protected route implementation.
// Redirects unauthenticated users to '/'.
// Redirects authenticated users without the required role (e.g., non-agent on /agent) to '/my-parcels'.
export default function ProtectedRoute({ children, requiredRole }) {
  const { token, role } = useAuth();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/my-parcels" replace />;
  }

  return children;
}
