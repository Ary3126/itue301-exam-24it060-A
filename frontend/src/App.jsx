import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import BookParcel from './pages/BookParcel';
import MyParcels from './pages/MyParcels';

// TASK 1: Lazy-loaded Agent Panel.
// Vite splits AgentPanel into a separate JS chunk loaded only when /agent is visited.
const AgentPanel = React.lazy(() => import('./pages/AgentPanel'));

// TASK 1: Client-side routing and protected pages.
export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            path="/book-parcel"
            element={
              <ProtectedRoute>
                <BookParcel />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-parcels"
            element={
              <ProtectedRoute>
                <MyParcels />
              </ProtectedRoute>
            }
          />

          <Route
            path="/agent"
            element={
              <ProtectedRoute allowedRoles={['agent']}>
                <Suspense fallback={<div className="container loading-state">Loading Agent Panel...</div>}>
                  <AgentPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route path="/" element={<Navigate to="/my-parcels" replace />} />
          <Route path="*" element={<Navigate to="/my-parcels" replace />} />
        </Routes>
      </main>
    </div>
  );
}
