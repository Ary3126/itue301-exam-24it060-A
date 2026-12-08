import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hubAPI, parcelAPI } from '../services/api';

/**
 * TASK 1 & TASK 2: BookParcelPage — Controlled booking form + POST /api/v1/parcels integration.
 * Loads operational origin hubs from GET /api/v1/hubs, preserves Task 1 derived estimated
 * charge during render, submits booking to backend, and displays server-returned trackingId & charge.
 */
export default function BookParcelPage() {
  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);

  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    async function loadHubs() {
      setHubsLoading(true);
      try {
        const res = await hubAPI.getHubs();
        if (!isMounted) return;
        const operationalHubs = (res.data?.data || []).filter((hub) => hub.isOperational);
        setHubs(operationalHubs);
        if (operationalHubs.length > 0) {
          setOriginHubId(operationalHubs[0]._id);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Unable to load origin hubs.');
        }
      } finally {
        if (isMounted) {
          setHubsLoading(false);
        }
      }
    }

    loadHubs();
    return () => {
      isMounted = false;
    };
  }, []);

  // TASK 1: Derived parcel charge calculation (never stored in separate state).
  const numericWeight = parseFloat(weightKg);
  const isWeightValid = Number.isFinite(numericWeight) && numericWeight > 0;
  const estimatedCharge = isWeightValid
    ? Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1))
    : 0;

  // TASK 2: Submit parcel booking using POST API.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError('');
    setBookedParcel(null);

    if (!originHubId || !destinationCity.trim()) {
      setError('Origin hub and destination city are required.');
      return;
    }

    if (!isWeightValid) {
      setError('Please enter a valid positive weight in kg.');
      return;
    }

    setSubmitting(true);
    try {
      // Do not send client-calculated charge; backend computes charge authoritatively
      const res = await parcelAPI.bookParcel({
        originHubId,
        destinationCity: destinationCity.trim(),
        weightKg: numericWeight,
        serviceType,
      });

      // TASK 2: Display server-generated tracking ID and backend-calculated charge.
      setBookedParcel(res.data?.data || null);
      setDestinationCity('');
      setWeightKg('');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Failed to book parcel. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Book a Parcel</h1>
        <p className="subtitle">
          Enter shipment details below to book a parcel and receive your server-generated tracking ID.
        </p>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}

        {bookedParcel && (
          <div className="alert alert-success">
            <h3>Parcel Booked Successfully</h3>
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
            No operational origin hubs are available right now.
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
                placeholder="e.g., Vadodara"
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
                  placeholder="e.g., 2"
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
                  <option value="standard">Standard</option>
                  <option value="express">Express</option>
                </select>
              </div>
            </div>

            <div className="estimate-banner">
              Estimated charge: <strong>₹{estimatedCharge}</strong>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Booking Parcel...' : 'Book Parcel'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
