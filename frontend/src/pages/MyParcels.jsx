import React, { useEffect, useState } from 'react';
import ParcelCard from '../components/ParcelCard';
import { parcelAPI } from '../services/api';

// TASK 1 & TASK 2: MyParcels dashboard.
// Displays all parcels booked by the authenticated customer and supports tracking ID lookup.
export default function MyParcels() {
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [trackingQuery, setTrackingQuery] = useState('');
  const [trackedParcel, setTrackedParcel] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);

  const loadMyParcels = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await parcelAPI.getMyParcels();
      setParcels(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your parcels.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyParcels();
  }, []);

  const handleTrackSearch = async (e) => {
    e.preventDefault();
    if (!trackingQuery.trim()) return;
    setTrackingLoading(true);
    setTrackError('');
    setTrackedParcel(null);

    try {
      const res = await parcelAPI.trackParcel(trackingQuery.trim());
      setTrackedParcel(res.data?.data || null);
    } catch (err) {
      setTrackError(err.response?.data?.message || 'Parcel not found.');
    } finally {
      setTrackingLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header page-header-row">
        <div>
          <h1>My Parcels</h1>
          <p className="subtitle">View your booked shipments and track live delivery status.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadMyParcels} disabled={loading}>
          Refresh
        </button>
      </div>

      {/* Quick Tracking Lookup */}
      <section className="card track-box">
        <form onSubmit={handleTrackSearch} className="track-form">
          <input
            type="text"
            value={trackingQuery}
            onChange={(e) => setTrackingQuery(e.target.value)}
            placeholder="Enter Tracking ID (e.g., SP-...)"
            aria-label="Tracking ID"
          />
          <button type="submit" className="btn btn-primary" disabled={trackingLoading}>
            {trackingLoading ? 'Searching...' : 'Track Parcel'}
          </button>
          {trackedParcel && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setTrackedParcel(null);
                setTrackingQuery('');
                setTrackError('');
              }}
            >
              Clear
            </button>
          )}
        </form>

        {trackError && <div className="alert alert-error mt-1">{trackError}</div>}
        {trackedParcel && (
          <div className="mt-1">
            <h3>Tracked Parcel Result</h3>
            <ParcelCard parcel={trackedParcel} />
          </div>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading your parcels...</div>
      ) : parcels.length === 0 ? (
        <div className="card empty-state">
          <p>You have not booked any parcels yet.</p>
        </div>
      ) : (
        <div className="parcel-grid">
          {parcels.map((parcel) => (
            <ParcelCard key={parcel._id} parcel={parcel} />
          ))}
        </div>
      )}
    </div>
  );
}
