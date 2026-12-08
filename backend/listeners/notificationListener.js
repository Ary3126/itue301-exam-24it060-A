const parcelEvents = require('../events/parcelEvents');

const NOTIFICATION_DELAY_MS = 2000;
const recentNotificationLogs = [];

/**
 * Records a timestamped notification log entry in memory and prints it.
 */
function recordNotification(phase, payload) {
  const entry = {
    phase,
    timestamp: new Date().toISOString(),
    trackingId: payload?.trackingId,
    destinationCity: payload?.destinationCity,
    customerEmail: payload?.customerEmail,
  };
  recentNotificationLogs.push(entry);
  if (recentNotificationLogs.length > 100) {
    recentNotificationLogs.shift();
  }
  console.log(
    `[NOTIFY] ${phase} [${entry.timestamp}] trackingId=${entry.trackingId} destination=${entry.destinationCity} email=${entry.customerEmail}`
  );
}

// Guard against duplicate listener registration if module is required multiple times
if (parcelEvents.listenerCount('parcel-booked') === 0) {
  // TASK 5: Asynchronous SMS notification listener for 'parcel-booked'.
  // Simulates a 2-second SMS dispatch without blocking the HTTP 201 response.
  parcelEvents.on('parcel-booked', (payload) => {
    try {
      if (!payload || !payload.trackingId) {
        throw new Error('Missing parcel payload for parcel-booked notification');
      }

      recordNotification('start', payload);

      setTimeout(() => {
        try {
          recordNotification('done', payload);
        } catch (err) {
          console.error(`[NOTIFY ERROR] [${new Date().toISOString()}]`, err.message);
        }
      }, NOTIFICATION_DELAY_MS);
    } catch (err) {
      console.error(`[NOTIFY ERROR] [${new Date().toISOString()}]`, err.message);
    }
  });
}

if (parcelEvents.listenerCount('error') === 0) {
  parcelEvents.on('error', (error) => {
    console.error(`[PARCEL EVENT ERROR] [${new Date().toISOString()}]`, error.message);
  });
}

module.exports = {
  recentNotificationLogs,
  NOTIFICATION_DELAY_MS,
};
