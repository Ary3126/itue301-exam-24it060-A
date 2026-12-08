import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { parcelAPI } from '../services/api';

const STATUS_OPTIONS = [
  'All',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

/**
 * TASK 2: MyParcelsPage — API integration, client-side filtering, and parcel cancellation.
 * Fetches the authenticated customer's parcels on mount, handles 401 logout,
 * filters parcels client-side without extra API calls, and wires PATCH /:id/cancel.
 */
export default function MyParcelsPage() {
  // TASK 2: Maintain loading, error and parcels states.
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    // TASK 2: Fetch customer parcels using GET API.
    async function fetchMyParcels() {
      setLoading(true);
      setError('');
      try {
        const res = await parcelAPI.getMyParcels();
        if (isMounted) {
          setParcels(res.data?.data || []);
        }
      } catch (err) {
        if (!isMounted) return;

        // TASK 2: Handle HTTP 401 and logout.
        if (err.response?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }

        setError('Unable to load your parcels. Please try again.');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchMyParcels();
    return () => {
      isMounted = false;
    };
  }, [logout, navigate]);

  // TASK 2: Client-side parcel status filtering.
  // Derived during render from the already-fetched parcels array (no extra API call).
  const filteredParcels =
    statusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  /**
   * TASK 2: Cancel parcel using PATCH API.
   * Resolves the parcel's MongoDB _id from trackingId, calls PATCH /api/v1/parcels/:id/cancel,
   * and updates the affected parcel in React state from the server response.
   *
   * @param {string} trackingId
   */
  const handleCancel = async (trackingId) => {
    const targetParcel = parcels.find((p) => p.trackingId === trackingId);
    if (!targetParcel) return;

    setError('');
    try {
      const res = await parcelAPI.cancelParcel(targetParcel._id);
      const updatedParcel = res.data?.data;

      // TASK 2: Update parcel state from server response without a full re-fetch.
      if (updatedParcel) {
        setParcels((prev) =>
          prev.map((parcel) => (parcel._id === updatedParcel._id ? updatedParcel : parcel))
        );
      }
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Failed to cancel parcel. Please try again.');
    }
  };

  return (
    <div className="container">
      <div className="page-header page-header-row">
        <div>
          <h1>My Parcels</h1>
          <p className="subtitle">View your booked shipments, filter by status, or cancel booked parcels.</p>
        </div>

        <div className="filter-control">
          <label htmlFor="statusFilter">Filter by status:</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading your parcels...</div>
      ) : filteredParcels.length === 0 ? (
        <div className="card empty-state">
          <p>
            {parcels.length === 0
              ? 'You have not booked any parcels yet.'
              : `No parcels found with status "${statusFilter}".`}
          </p>
        </div>
      ) : (
        <div className="parcel-grid">
          {filteredParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
