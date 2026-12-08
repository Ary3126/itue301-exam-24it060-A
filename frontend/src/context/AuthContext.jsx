import React, { createContext, useContext, useState } from 'react';

// TASK 1: Global authentication state using Context API.
// Maintains { customer, token, role } in React state and exposes login() and logout().
const AuthContext = createContext(null);

function getInitialAuthState() {
  try {
    const saved = localStorage.getItem('swiftparcel_auth');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        customer: parsed.customer || null,
        token: parsed.token || null,
        role: parsed.role || null,
      };
    }
  } catch {
    // Ignore malformed storage
  }
  return { customer: null, token: null, role: null };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(getInitialAuthState);

  /**
   * Stores authenticated user, JWT token, and role in global state.
   */
  const login = ({ customer, token, role }) => {
    const nextState = { customer, token, role };
    setAuth(nextState);
    localStorage.setItem('swiftparcel_auth', JSON.stringify(nextState));
    if (token) {
      localStorage.setItem('swiftparcel_token', token);
    }
  };

  /**
   * Clears authentication state for unauthenticated users.
   */
  const logout = () => {
    setAuth({ customer: null, token: null, role: null });
    localStorage.removeItem('swiftparcel_auth');
    localStorage.removeItem('swiftparcel_token');
  };

  const value = {
    customer: auth.customer,
    token: auth.token,
    role: auth.role,
    isAuthenticated: Boolean(auth.token),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
