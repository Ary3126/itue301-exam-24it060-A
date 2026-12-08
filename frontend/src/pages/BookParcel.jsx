import React, { useEffect, useState } from 'react';
import { hubAPI, parcelAPI } from '../services/api';

// TASK 1 & TASK 2: BookParcel page.
// Fetches cached hub list, submits booking to backend, and displays the backend-calculated charge.
export default function BookParcel() {
  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadHubs() {
      setHubsLoading(true);
      setError('');
      try {
        const res = await hubAPI.getHubs();
        if (!active) return;
        const operationalHubs = (res.data?.data || []).filter((h) => h.isOperational);
        setHubs(operationalHubs);
        if (operationalHubs.length > 0) {
          setOriginHubId(operationalHubs[0]._id);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load origin hubs.');
        }
      } finally {
        if (active) setHubsLoading(false);
      }
    }
    loadHubs();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedParcel(null);
    setSubmitting(true);

    try {
      const res = await parcelAPI.bookParcel({
        originHubId,
        destinationCity,
        weightKg: Number(weightKg),
        serviceType,
      });
      setBookedParcel(res.data.data);
      setDestinationCity('');
      setWeightKg('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to book parcel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Book a Parcel</h1>
        <p className="subtitle">
          Select an origin hub, enter parcel details, and receive your instant tracking ID and backend-verified charge.
        </p>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}

        {bookedParcel && (
          <div className="alert alert-success">
            <h3>Parcel Booked Successfully!</h3>
            <p>
              <strong>Tracking ID:</strong> {bookedParcel.trackingId}
            </p>
            <p>
              <strong>Backend-Calculated Charge:</strong> ₹{bookedParcel.charge}
            </p>
            <p>
              <strong>Status:</strong> {bookedParcel.status}
            </p>
          </div>
        )}

        {hubsLoading ? (
          <div className="loading-state">Loading available origin hubs...</div>
        ) : hubs.length === 0 ? (
          <div className="alert alert-error">
            No operational hubs are available right now. Please contact an administrator.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="originHub">Origin Hub</label>
              <select
                id="originHub"
                value={originHubId}
                onChange={(e) => setOriginHubId(e.target.value)}
                required
              >
                {hubs.map((hub) => (
                  <option key={hub._id} value={hub._id}>
                    {hub.name} — {hub.city} ({hub.pincode})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="destinationCity">Destination City</label>
              <input
                id="destinationCity"
                type="text"
                value={destinationCity}
                onChange={(e) => setDestinationCity(e.target.value)}
                placeholder="e.g., Ahmedabad"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="weightKg">Weight (kg)</label>
                <input
                  id="weightKg"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="e.g., 2.5"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="serviceType">Service Type</label>
                <select
                  id="serviceType"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                >
                  <option value="standard">Standard (₹50 + ₹20/kg)</option>
                  <option value="express">Express (1.5× Standard)</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Booking Parcel...' : 'Confirm & Book Parcel'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
