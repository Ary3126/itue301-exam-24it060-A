import React from 'react';

// TASK 2: Lazy-loaded AgentPanel with Suspense.
// Accessible only to users with role 'agent' (non-agents redirect to /my-parcels).
export default function AgentPanel() {
  return (
    <div className="container">
      <div className="page-header">
        <h1>Delivery Agent Panel</h1>
        <p className="subtitle">
          Authorized agent workspace for managing active courier dispatches.
        </p>
      </div>

      <section className="card">
        <h2>Parcel Status Updates</h2>
        <p className="subtitle">
          Placeholder section for delivery agents to update parcel transit and delivery statuses.
        </p>
      </section>
    </div>
  );
}
