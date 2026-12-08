import React, { useState } from 'react';
import ParcelCard from '../components/ParcelCard';

// Sample Task 1 parcels showcasing all status badges, express tag, and cancel behavior
const INITIAL_PARCELS = [
  {
    trackingId: 'SP-2026-1001',
    destinationCity: 'Ahmedabad',
    weightKg: 2,
    serviceType: 'express',
    status: 'booked',
    charge: 135,
  },
  {
    trackingId: 'SP-2026-1002',
    destinationCity: 'Surat',
    weightKg: 3,
    serviceType: 'standard',
    status: 'in-transit',
    charge: 110,
  },
  {
    trackingId: 'SP-2026-1003',
    destinationCity: 'Vadodara',
    weightKg: 1.5,
    serviceType: 'express',
    status: 'out-for-delivery',
    charge: 120,
  },
  {
    trackingId: 'SP-2026-1004',
    destinationCity: 'Rajkot',
    weightKg: 4,
    serviceType: 'standard',
    status: 'delivered',
    charge: 130,
  },
];

// TASK 1: MyParcelsPage displays customer parcels using the reusable ParcelCard component.
export default function MyParcelsPage() {
  const [parcels, setParcels] = useState(INITIAL_PARCELS);

  const handleCancel = (trackingId) => {
    setParcels((prev) =>
      prev.map((parcel) =>
        parcel.trackingId === trackingId ? { ...parcel, status: 'cancelled' } : parcel
      )
    );
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>My Parcels</h1>
        <p className="subtitle">Track your booked shipments and cancel pending bookings.</p>
      </div>

      <div className="parcel-grid">
        {parcels.map((parcel) => (
          <ParcelCard
            key={parcel.trackingId}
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
    </div>
  );
}
