const EventEmitter = require('events');

// TASK 5: Asynchronous event-driven processing using EventEmitter.
// Note: EventEmitter is an in-process event mechanism (not a durable distributed queue).
// It allows API handlers to return immediately while background logging/notification tasks run asynchronously.

class SwiftParcelEventEmitter extends EventEmitter {}

const parcelEvents = new SwiftParcelEventEmitter();

// Store recent event logs in memory for diagnostics/testing if needed
const recentEventLogs = [];

/**
 * Helper to record timestamped event logs safely.
 * @param {string} eventName
 * @param {object} payload
 */
function recordEventLog(eventName, payload) {
  const entry = {
    event: eventName,
    timestamp: new Date().toISOString(),
    payload,
  };
  recentEventLogs.push(entry);
  if (recentEventLogs.length > 100) {
    recentEventLogs.shift();
  }
  console.log(`[EVENT ${entry.timestamp}] ${eventName}:`, JSON.stringify(payload));
}

// Register listener for 'parcelBooked'
parcelEvents.on('parcelBooked', (parcelData) => {
  // Schedule background task on next tick so HTTP response is never blocked
  setImmediate(() => {
    try {
      recordEventLog('parcelBooked', {
        trackingId: parcelData.trackingId,
        customerId: parcelData.customerId,
        destinationCity: parcelData.destinationCity,
        charge: parcelData.charge,
        status: parcelData.status,
      });
    } catch (err) {
      parcelEvents.emit('error', err);
    }
  });
});

// Register listener for 'parcelStatusUpdated'
parcelEvents.on('parcelStatusUpdated', (updateData) => {
  setImmediate(() => {
    try {
      recordEventLog('parcelStatusUpdated', {
        trackingId: updateData.trackingId,
        previousStatus: updateData.previousStatus,
        newStatus: updateData.newStatus,
        updatedBy: updateData.updatedBy,
      });
    } catch (err) {
      parcelEvents.emit('error', err);
    }
  });
});

// Handle listener errors gracefully so unhandled 'error' events do not crash Node.js
parcelEvents.on('error', (error) => {
  console.error(`[EVENT ERROR ${new Date().toISOString()}]`, error.message);
});

module.exports = {
  parcelEvents,
  recentEventLogs,
};
