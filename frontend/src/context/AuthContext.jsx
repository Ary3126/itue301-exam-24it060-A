import React, { createContext, useContext, useState } from 'react';
import { authAPI } from '../services/api';

// TASK 1: Global authentication state.
// Provides user info, JWT token, login/register/logout actions across the React app.
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('swiftparcel_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('swiftparcel_token'));
  const [loading, setLoading] = useState(false);

  const persistSession = (nextToken, nextUser) => {
    localStorage.setItem('swiftparcel_token', nextToken);
    localStorage.setItem('swiftparcel_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  /**
   * Logs in a user against POST /api/v1/auth/login and stores the JWT + user role.
   */
  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await authAPI.login({ email, password });
      const { token: jwtToken, user: userData } = response.data;
      persistSession(jwtToken, userData);
      return userData;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Registers a new customer against POST /api/v1/auth/register.
   */
  const register = async (formData) => {
    setLoading(true);
    try {
      const response = await authAPI.register(formData);
      const { token: jwtToken, user: userData } = response.data;
      persistSession(jwtToken, userData);
      return userData;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('swiftparcel_token');
    localStorage.removeItem('swiftparcel_user');
    setToken(null);
    setUser(null);
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
