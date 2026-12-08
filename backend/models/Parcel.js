const mongoose = require('mongoose');

// TASK 3: Mongoose schema validation for Parcel collection.
// Tracks booked parcels, their origin hub, weight, service type, backend-computed charge, and status.
const parcelSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      unique: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer reference is required'],
    },
    originHubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Origin hub reference is required'],
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      minlength: [2, 'Destination city must be at least 2 characters'],
      maxlength: [80, 'Destination city cannot exceed 80 characters'],
    },
    weightKg: {
      type: Number,
      required: [true, 'Parcel weight is required'],
      validate: {
        validator: (value) => typeof value === 'number' && value > 0,
        message: 'weightKg must be a positive number greater than 0',
      },
    },
    serviceType: {
      type: String,
      required: [true, 'Service type is required'],
      enum: {
        values: ['standard', 'express'],
        message: 'serviceType must be either standard or express',
      },
    },
    charge: {
      type: Number,
      required: [true, 'Charge is required'],
      min: [0, 'charge must be non-negative'],
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'],
        message: 'Invalid parcel status',
      },
      default: 'booked',
    },
  },
  {
    timestamps: true,
    // Explicit collection name as required by specification
    collection: 'Parcel',
  }
);

module.exports = mongoose.model('Parcel', parcelSchema, 'Parcel');
