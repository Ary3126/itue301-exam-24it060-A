import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { parcelAPI } from '../services/api';

const NEXT_STATUS_OPTIONS = {
  booked: ['in-transit', 'cancelled'],
  'in-transit': ['out-for-delivery', 'cancelled'],
  'out-for-delivery': ['delivered'],
  delivered: [],
  cancelled: [],
};

// TASK 2 & TASK 3: Lazy-loaded AgentPanel connected to GET /api/v1/parcels and PATCH /api/v1/parcels/:id/status.
// Displays all customer parcels and lets delivery agents perform concurrency-safe status updates.
export default function AgentPanel() {
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const { logout } = useAuth();
  const navigate = useNavigate();

  const fetchParcels = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await parcelAPI.getAllParcels();
      setParcels(res.data?.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Unable to load customer parcels.');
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
      const res = await parcelAPI.updateParcelStatus(parcel._id, nextStatus, parcel.status);
      const updated = res.data?.data;
      if (updated) {
        setParcels((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      }
      setFeedback(res.data?.message || `Updated ${parcel.trackingId} to ${nextStatus}.`);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Failed to update parcel status.');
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
            View customer parcels and apply permitted delivery status updates.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchParcels} disabled={loading}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="loading-state">Loading customer parcels...</div>
      ) : parcels.length === 0 ? (
        <div className="card empty-state">
          <p>No customer parcels found.</p>
        </div>
      ) : (
        <div className="parcel-grid">
          {parcels.map((parcel) => {
            const allowedNext = NEXT_STATUS_OPTIONS[parcel.status] || [];
            return (
              <div key={parcel._id} className="agent-card-wrapper">
                <ParcelCard
                  trackingId={parcel.trackingId}
                  destinationCity={parcel.destinationCity}
                  weightKg={parcel.weightKg}
                  serviceType={parcel.serviceType}
                  status={parcel.status}
                  charge={parcel.charge}
                />
                <div className="card mt-half">
                  <p className="detail-label">
                    Customer: <strong>{parcel.customerId?.name || 'Customer'}</strong> (
                    {parcel.customerId?.email || 'N/A'})
                  </p>
                  {allowedNext.length === 0 ? (
                    <p className="terminal-note mt-half">No further status updates available</p>
                  ) : (
                    <div className="agent-actions mt-half">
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
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
