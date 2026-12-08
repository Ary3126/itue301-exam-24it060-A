import React from 'react';

// TASK 1: Reusable ParcelCard component.
// Accepts parcel details via props and renders consistent tracking, service, charge,
// and status badge information across MyParcels and AgentPanel.
export default function ParcelCard({ parcel, children }) {
  const originLabel = parcel.originHubId
    ? `${parcel.originHubId.name} (${parcel.originHubId.city})`
    : 'Origin Hub';

  const statusLabel = parcel.status ? parcel.status.replace(/-/g, ' ') : 'unknown';

  return (
    <article className="parcel-card">
      <div className="parcel-card-header">
        <div>
          <span className="tracking-label">Tracking ID</span>
          <h3 className="tracking-id">{parcel.trackingId}</h3>
        </div>
        <span className={`status-badge status-${parcel.status}`}>{statusLabel}</span>
      </div>

      <div className="parcel-details-grid">
        <div>
          <span className="detail-label">Origin Hub</span>
          <p className="detail-value">{originLabel}</p>
        </div>
        <div>
          <span className="detail-label">Destination</span>
          <p className="detail-value">{parcel.destinationCity}</p>
        </div>
        <div>
          <span className="detail-label">Weight</span>
          <p className="detail-value">{parcel.weightKg} kg</p>
        </div>
        <div>
          <span className="detail-label">Service</span>
          <p className="detail-value capitalize">{parcel.serviceType}</p>
        </div>
        <div>
          <span className="detail-label">Charge</span>
          <p className="detail-value price">₹{parcel.charge}</p>
        </div>
        {parcel.customerId?.name && (
          <div>
            <span className="detail-label">Customer</span>
            <p className="detail-value">{parcel.customerId.name}</p>
          </div>
        )}
      </div>

      {children && <div className="parcel-card-actions">{children}</div>}
    </article>
  );
}
