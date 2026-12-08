import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';

// TASK 2: Lazy-loaded AgentPanel with Suspense.
// Dynamically imported so Vite emits a separate JS chunk downloaded only when /agent is visited.
const AgentPanel = React.lazy(() => import('./pages/AgentPanel'));

// TASK 1: Client-side routing.
export default function App() {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<LoginPage />} />

          <Route
            path="/book"
            element={
              <ProtectedRoute>
                <BookParcelPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-parcels"
            element={
              <ProtectedRoute>
                <MyParcelsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/agent"
            element={
              <ProtectedRoute requiredRole="agent">
                <Suspense
                  fallback={<div className="container loading-state">Loading agent tools...</div>}
                >
                  <AgentPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
