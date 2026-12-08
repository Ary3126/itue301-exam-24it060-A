import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1: Reusable NavBar component using React Router Link (no full-page reloads).
// Displays role-based navigation links and logout button when authenticated.
export default function NavBar() {
  const { token, customer, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={token ? '/my-parcels' : '/'} className="brand">
          <span className="brand-badge">SP</span>
          <span>SwiftParcel</span>
        </Link>

        <nav className="nav-links">
          {token ? (
            <>
              <Link to="/book" className="nav-link">
                Book Parcel
              </Link>
              <Link to="/my-parcels" className="nav-link">
                My Parcels
              </Link>
              {role === 'agent' && (
                <Link to="/agent" className="nav-link">
                  Agent Panel
                </Link>
              )}
              <div className="user-pill">
                <span className="user-name">{customer?.name || customer?.email}</span>
                <span className={`role-tag role-${role}`}>{role}</span>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/" className="nav-link">
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
