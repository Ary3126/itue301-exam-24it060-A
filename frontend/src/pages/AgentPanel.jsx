import React, { useEffect, useState } from 'react';
import ParcelCard from '../components/ParcelCard';
import { parcelAPI } from '../services/api';

// TASK 1: Lazy-loaded Agent Panel.
// Restricted to users with role 'agent'. Displays all parcels and allows permitted
// atomic status updates with optimistic/precondition conflict handling.
const NEXT_STATUS_OPTIONS = {
  booked: ['in-transit', 'cancelled'],
  'in-transit': ['out-for-delivery', 'cancelled'],
  'out-for-delivery': ['delivered'],
  delivered: [],
  cancelled: [],
};

export default function AgentPanel() {
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchParcels = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await parcelAPI.getAllParcels();
      setParcels(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load parcels for agent dispatch.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParcels();
  }, []);

  const handleStatusUpdate = async (parcel, nextStatus) => {
    setUpdatingId(parcel._id);
    setError('');
    setFeedback('');

    try {
      // Pass parcel.status as expectedStatus for concurrency-safe atomic update
      const res = await parcelAPI.updateParcelStatus(parcel._id, nextStatus, parcel.status);
      setFeedback(res.data?.message || `Updated ${parcel.trackingId} to ${nextStatus}`);
      await fetchParcels();
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to update parcel status. Please refresh and retry.'
      );
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <div className="container">
      <div className="page-header page-header-row">
        <div>
          <h1>Delivery Agent Panel</h1>
          <p className="subtitle">
            Manage active shipments and apply concurrency-safe parcel status transitions.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchParcels} disabled={loading}>
          Refresh List
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="loading-state">Loading delivery queue...</div>
      ) : parcels.length === 0 ? (
        <div className="card empty-state">
          <p>No parcels in the system yet.</p>
        </div>
      ) : (
        <div className="parcel-grid">
          {parcels.map((parcel) => {
            const allowedNext = NEXT_STATUS_OPTIONS[parcel.status] || [];
            return (
              <ParcelCard key={parcel._id} parcel={parcel}>
                {allowedNext.length === 0 ? (
                  <span className="terminal-note">No further status updates available</span>
                ) : (
                  <div className="agent-actions">
                    {allowedNext.map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        className={`btn btn-sm ${
                          nextStatus === 'cancelled' ? 'btn-danger' : 'btn-primary'
                        }`}
                        disabled={updatingId === parcel._id}
                        onClick={() => handleStatusUpdate(parcel, nextStatus)}
                      >
                        {updatingId === parcel._id
                          ? 'Updating...'
                          : `Mark ${nextStatus.replace(/-/g, ' ')}`}
                      </button>
                    ))}
                  </div>
                )}
              </ParcelCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
