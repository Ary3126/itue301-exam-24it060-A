import React, { useState } from 'react';
import ParcelCard from '../components/ParcelCard';

// TASK 1: Lazy-loaded AgentPanel.
// Accessible only to users with role 'agent'. Loaded dynamically via React.lazy().
const INITIAL_DISPATCH_PARCELS = [
  {
    trackingId: 'SP-2026-2001',
    destinationCity: 'Surat',
    weightKg: 2,
    serviceType: 'express',
    status: 'booked',
    charge: 135,
  },
  {
    trackingId: 'SP-2026-2002',
    destinationCity: 'Vadodara',
    weightKg: 3,
    serviceType: 'standard',
    status: 'in-transit',
    charge: 110,
  },
];

const NEXT_STATUS = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered',
};

export default function AgentPanel() {
  const [parcels, setParcels] = useState(INITIAL_DISPATCH_PARCELS);

  const handleAdvanceStatus = (trackingId) => {
    setParcels((prev) =>
      prev.map((parcel) => {
        if (parcel.trackingId !== trackingId) return parcel;
        const nextStatus = NEXT_STATUS[parcel.status];
        return nextStatus ? { ...parcel, status: nextStatus } : parcel;
      })
    );
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Delivery Agent Panel</h1>
        <p className="subtitle">Manage active courier dispatches and advance delivery status.</p>
      </div>

      <div className="parcel-grid">
        {parcels.map((parcel) => (
          <div key={parcel.trackingId} className="agent-card-wrapper">
            <ParcelCard
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
            />
            {NEXT_STATUS[parcel.status] && (
              <button
                type="button"
                className="btn btn-primary btn-sm mt-half"
                onClick={() => handleAdvanceStatus(parcel.trackingId)}
              >
                Advance to {NEXT_STATUS[parcel.status].replace(/-/g, ' ')}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
