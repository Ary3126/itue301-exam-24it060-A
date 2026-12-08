const mongoose = require('mongoose');

// TASK 3: Mongoose schema validation for Hub collection.
// Represents regional courier hubs where parcels originate.
const hubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hub name is required'],
      trim: true,
      minlength: [2, 'Hub name must be at least 2 characters'],
      maxlength: [120, 'Hub name cannot exceed 120 characters'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      minlength: [2, 'City must be at least 2 characters'],
      maxlength: [80, 'City cannot exceed 80 characters'],
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [/^\d{6}$/, 'Pincode must be a valid 6-digit number'],
    },
    isOperational: {
      type: Boolean,
      required: [true, 'Operational status is required'],
      default: true,
      validate: {
        validator: (value) => typeof value === 'boolean',
        message: 'isOperational must be a boolean value',
      },
    },
  },
  {
    timestamps: true,
    // Explicit collection name as required by specification
    collection: 'Hub',
  }
);

module.exports = mongoose.model('Hub', hubSchema, 'Hub');
