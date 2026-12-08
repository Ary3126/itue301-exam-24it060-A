import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1: Navigation bar component.
// Displays role-aware links and current user session status.
export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-badge">SP</span>
          <span>SwiftParcel</span>
        </Link>

        <nav className="nav-links">
          {isAuthenticated ? (
            <>
              <NavLink to="/book-parcel" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                Book Parcel
              </NavLink>
              <NavLink to="/my-parcels" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                My Parcels
              </NavLink>
              {user?.role === 'agent' && (
                <NavLink to="/agent" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  Agent Panel
                </NavLink>
              )}
              <div className="user-pill">
                <span className="user-name">{user?.name}</span>
                <span className={`role-tag role-${user?.role}`}>{user?.role}</span>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/login" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Login
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
