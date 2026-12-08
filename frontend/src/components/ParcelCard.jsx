import React from 'react';

// TASK 1: Reusable ParcelCard component.
// Presentational component: receives all parcel fields via props and never calls backend APIs directly.
const STATUS_COLOR_MAP = {
  booked: 'blue',
  'in-transit': 'orange',
  'out-for-delivery': 'purple',
  delivered: 'green',
  cancelled: 'grey',
};

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const badgeColor = STATUS_COLOR_MAP[status] || 'grey';
  const statusLabel = status ? status.replace(/-/g, ' ') : 'unknown';

  return (
    <article className="parcel-card">
      <div className="parcel-card-header">
        <div>
          <span className="tracking-label">Tracking ID</span>
          <h3 className="tracking-id">{trackingId}</h3>
        </div>
        <div className="badge-group">
          {serviceType === 'express' && <span className="express-tag">EXPRESS</span>}
          <span className={`status-badge badge-${badgeColor}`}>{statusLabel}</span>
        </div>
      </div>

      <div className="parcel-details-grid">
        <div>
          <span className="detail-label">Destination</span>
          <p className="detail-value">{destinationCity}</p>
        </div>
        <div>
          <span className="detail-label">Weight</span>
          <p className="detail-value">{weightKg} kg</p>
        </div>
        <div>
          <span className="detail-label">Service Type</span>
          <p className="detail-value capitalize">{serviceType}</p>
        </div>
        <div>
          <span className="detail-label">Charge</span>
          <p className="detail-value price">₹{charge}</p>
        </div>
      </div>

      {status === 'booked' && typeof onCancel === 'function' && (
        <div className="parcel-card-actions">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(trackingId)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
