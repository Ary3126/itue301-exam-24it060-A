import React, { useState } from 'react';

const HUB_OPTIONS = [
  'Ahmedabad Central Hub (Ahmedabad)',
  'Surat Express Hub (Surat)',
  'Vadodara Regional Hub (Vadodara)',
];

// TASK 1: Controlled booking form.
// Uses useState for form inputs and derives the estimated charge during render.
export default function BookParcelPage() {
  const [originHub, setOriginHub] = useState(HUB_OPTIONS[0]);
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  // TASK 1: Derived parcel charge calculation.
  // Computed directly from weightKg and serviceType without storing in separate useState.
  const numericWeight = parseFloat(weightKg);
  const isWeightValid = Number.isFinite(numericWeight) && numericWeight > 0;
  const estimatedCharge = isWeightValid
    ? Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1))
    : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setConfirmation(null);

    if (!originHub.trim() || !destinationCity.trim()) {
      setError('Origin hub and destination city are required.');
      return;
    }

    if (!isWeightValid) {
      setError('Please enter a valid positive weight in kg.');
      return;
    }

    setConfirmation({
      originHub,
      destinationCity: destinationCity.trim(),
      weightKg: numericWeight,
      serviceType,
      estimatedCharge,
    });
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Book a Parcel</h1>
        <p className="subtitle">
          Enter shipment details below to preview your live estimated courier charge.
        </p>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}

        {confirmation && (
          <div className="alert alert-success">
            <h3>Booking Summary Ready</h3>
            <p>
              <strong>Origin:</strong> {confirmation.originHub}
            </p>
            <p>
              <strong>Destination:</strong> {confirmation.destinationCity}
            </p>
            <p>
              <strong>Service:</strong> {confirmation.serviceType} ({confirmation.weightKg} kg)
            </p>
            <p>
              <strong>Estimated Charge:</strong> ₹{confirmation.estimatedCharge}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-group">
            <label htmlFor="originHub">Origin Hub</label>
            <select
              id="originHub"
              value={originHub}
              onChange={(e) => setOriginHub(e.target.value)}
            >
              {HUB_OPTIONS.map((hub) => (
                <option key={hub} value={hub}>
                  {hub}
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

          <button type="submit" className="btn btn-primary">
            Book Parcel
          </button>
        </form>
      </div>
    </div>
  );
}
