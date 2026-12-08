import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// TASK 1 & TASK 2: Login (and Customer Registration) page with AuthContext & backend API integration.
export default function Login() {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const { login, register, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      let loggedInUser;
      if (isRegisterMode) {
        loggedInUser = await register({ name, email, phone, password });
      } else {
        loggedInUser = await login(email, password);
      }

      if (loggedInUser?.role === 'agent') {
        navigate('/agent', { replace: true });
      } else {
        navigate('/my-parcels', { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Authentication failed. Please check your credentials and try again.'
      );
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <h1>{isRegisterMode ? 'Create Customer Account' : 'SwiftParcel Login'}</h1>
        <p className="subtitle">
          {isRegisterMode
            ? 'Register to book and track your courier parcels.'
            : 'Sign in to book parcels, track deliveries, or manage dispatches.'}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-stack">
          {isRegisterMode && (
            <>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Patel"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="phone">Phone Number</label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Please wait...' : isRegisterMode ? 'Register' : 'Sign In'}
          </button>
        </form>

        <div className="auth-toggle">
          {isRegisterMode ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setIsRegisterMode((prev) => !prev);
              setError('');
            }}
          >
            {isRegisterMode ? 'Sign In' : 'Register as Customer'}
          </button>
        </div>
      </div>
    </div>
  );
}
