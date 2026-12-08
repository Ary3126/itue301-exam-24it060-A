// TASK 1 & TASK 4: Parcel charge calculation.

/**
 * Calculates the parcel shipping charge on the backend so client-submitted
 * prices are never trusted.
 *
 * Formula:
 *   Base charge = 50 + (20 * weightKg)
 *   If serviceType === 'express', multiply by 1.5
 *   Round to nearest rupee.
 *
 * @param {number} weightKg - Positive parcel weight in kilograms.
 * @param {'standard'|'express'} serviceType - Delivery speed tier.
 * @returns {number} Rounded charge in INR (₹).
 */
function calculateParcelCharge(weightKg, serviceType) {
  const numericWeight = Number(weightKg);
  if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
    throw new Error('Parcel weightKg must be a positive number');
  }

  if (serviceType !== 'standard' && serviceType !== 'express') {
    throw new Error('serviceType must be either standard or express');
  }

  const baseCharge = 50 + 20 * numericWeight;
  const finalCharge = serviceType === 'express' ? baseCharge * 1.5 : baseCharge;
  return Math.round(finalCharge);
}

module.exports = { calculateParcelCharge };
