const EventEmitter = require('events');

// TASK 5: Custom EventEmitter class for asynchronous parcel events.
// Exports a single shared instance so controllers and listeners communicate over the same emitter.
class ParcelEvents extends EventEmitter {}

module.exports = new ParcelEvents();
