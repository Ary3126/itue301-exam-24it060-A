const mongoose = require('mongoose');

// TASK 4: Parcel Schema Validation.
// Tracks booked parcels, their origin hub, weight (0.1–30 kg), service type, charge, and status.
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
      min: [0.1, 'weightKg must be at least 0.1 kg'],
      max: [30, 'weightKg cannot exceed 30 kg'],
    },
    serviceType: {
      type: String,
      required: [true, 'Service type is required'],
      enum: {
        values: ['standard', 'express'],
        message: 'serviceType must be either standard or express',
      },
      default: 'standard',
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
    // Explicit collection name consistent with the existing project
    collection: 'Parcel',
  }
);

// TASK 4: Compound index for fetching a customer's newest parcels first.
parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema, 'Parcel');
