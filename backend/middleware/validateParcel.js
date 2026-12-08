// TASK 3: Validate parcel request before database operations.
// Checks destinationCity, weightKg, and serviceType and returns HTTP 400 on invalid input
// before any MongoDB query is executed.
const validateParcel = (req, res, next) => {
  const { destinationCity, weightKg, serviceType } = req.body || {};

  if (typeof destinationCity !== 'string' || destinationCity.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'destinationCity is required and must be a non-empty string.',
    });
  }

  const numericWeight = typeof weightKg === 'number' ? weightKg : Number(weightKg);
  if (weightKg === undefined || weightKg === null || weightKg === '' || !Number.isFinite(numericWeight) || numericWeight <= 0) {
    return res.status(400).json({
      success: false,
      message: 'weightKg must be a valid positive number greater than 0.',
    });
  }

  if (serviceType !== 'standard' && serviceType !== 'express') {
    return res.status(400).json({
      success: false,
      message: 'serviceType must be either standard or express.',
    });
  }

  next();
};

module.exports = validateParcel;
