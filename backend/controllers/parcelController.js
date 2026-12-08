const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const { calculateParcelCharge } = require('../services/chargeService');
const { parcelEvents } = require('../services/eventService');

// Permitted parcel status transitions to prevent invalid or out-of-order updates
const ALLOWED_TRANSITIONS = {
  booked: ['in-transit', 'cancelled'],
  'in-transit': ['out-for-delivery', 'cancelled'],
  'out-for-delivery': ['delivered'],
  delivered: [],
  cancelled: [],
};

/**
 * Generates a readable, unique parcel tracking ID.
 * @returns {string}
 */
function generateTrackingId() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SP-${timePart}-${randomPart}`;
}

/**
 * TASK 1, TASK 4 & TASK 5: Book a new parcel.
 * - Verifies the origin hub exists and is operational.
 * - Calculates shipping charge strictly on the backend (never trusts client charge).
 * - Saves parcel and emits asynchronous 'parcelBooked' event without blocking response.
 */
exports.bookParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.body;

    if (!originHubId || !destinationCity || weightKg === undefined || !serviceType) {
      return res.status(400).json({
        success: false,
        message: 'originHubId, destinationCity, weightKg, and serviceType are required.',
      });
    }

    const numericWeight = Number(weightKg);
    if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
      return res.status(400).json({
        success: false,
        message: 'weightKg must be a positive number greater than 0.',
      });
    }

    if (serviceType !== 'standard' && serviceType !== 'express') {
      return res.status(400).json({
        success: false,
        message: 'serviceType must be either standard or express.',
      });
    }

    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Selected origin hub was not found.',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Selected origin hub is currently not operational.',
      });
    }

    // Backend-computed charge (ignores any charge sent in req.body)
    const charge = calculateParcelCharge(numericWeight, serviceType);
    const trackingId = generateTrackingId();

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity: String(destinationCity).trim(),
      weightKg: numericWeight,
      serviceType,
      charge,
      status: 'booked',
    });

    await parcel.populate('originHubId', 'name city pincode');

    // TASK 5: Emit asynchronous event for background logging/notification
    parcelEvents.emit('parcelBooked', {
      trackingId: parcel.trackingId,
      customerId: req.user.id,
      destinationCity: parcel.destinationCity,
      charge: parcel.charge,
      status: parcel.status,
    });

    return res.status(201).json({
      success: true,
      message: 'Parcel booked successfully.',
      data: parcel,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 2 & TASK 3: Get parcels belonging only to the authenticated customer.
 * Prevents customers from viewing another customer's private parcel list.
 */
exports.getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .populate('originHubId', 'name city pincode')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      data: parcels,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 2 & TASK 3: Track a parcel by its trackingId.
 * Customers may only track their own parcels; agents and admins can track any parcel.
 */
exports.trackParcel = async (req, res, next) => {
  try {
    const { trackingId } = req.params;
    const parcel = await Parcel.findOne({ trackingId: String(trackingId).trim() })
      .populate('originHubId', 'name city pincode')
      .populate('customerId', 'name email');

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: `No parcel found with tracking ID ${trackingId}.`,
      });
    }

    if (
      req.user.role === 'customer' &&
      parcel.customerId._id.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only track your own parcels.',
      });
    }

    return res.status(200).json({
      success: true,
      data: parcel,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 3: List all parcels for delivery agents and admins.
 */
exports.getAllParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .populate('originHubId', 'name city pincode')
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      data: parcels,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 3 & TASK 5: Atomic, concurrency-safe parcel status update for agents/admins.
 * Uses MongoDB findOneAndUpdate with status precondition so simultaneous agent
 * updates cannot silently overwrite each other or violate transition rules.
 */
exports.updateParcelStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status: newStatus, expectedStatus } = req.body;

    const validStatuses = Object.keys(ALLOWED_TRANSITIONS);
    if (!newStatus || !validStatuses.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(', ')}.`,
      });
    }

    // Determine which source statuses are permitted to transition to newStatus
    const validFromStatuses = Object.entries(ALLOWED_TRANSITIONS)
      .filter(([, targets]) => targets.includes(newStatus))
      .map(([from]) => from);

    // If the client specifies expectedStatus, validate that transition explicitly
    if (expectedStatus !== undefined) {
      if (!validStatuses.includes(expectedStatus)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid expectedStatus value.',
        });
      }
      if (!ALLOWED_TRANSITIONS[expectedStatus].includes(newStatus)) {
        return res.status(409).json({
          success: false,
          message: `Transition from '${expectedStatus}' to '${newStatus}' is not permitted.`,
        });
      }
    }

    const filter = {
      _id: id,
      status: expectedStatus !== undefined ? expectedStatus : { $in: validFromStatuses },
    };

    // Atomic conditional update prevents race conditions / blind overwrites
    const updatedParcel = await Parcel.findOneAndUpdate(
      filter,
      { $set: { status: newStatus } },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('originHubId', 'name city pincode')
      .populate('customerId', 'name email phone');

    if (!updatedParcel) {
      const existing = await Parcel.findById(id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Parcel not found.',
        });
      }

      return res.status(409).json({
        success: false,
        message: `Conflict: Parcel is currently '${existing.status}' and cannot transition to '${newStatus}'${
          expectedStatus ? ` (expected '${expectedStatus}')` : ''
        }.`,
      });
    }

    // Emit asynchronous status update event
    parcelEvents.emit('parcelStatusUpdated', {
      trackingId: updatedParcel.trackingId,
      previousStatus: expectedStatus || 'validated-previous',
      newStatus: updatedParcel.status,
      updatedBy: req.user.email,
    });

    return res.status(200).json({
      success: true,
      message: `Parcel status updated to '${updatedParcel.status}'.`,
      data: updatedParcel,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 2: Cancel a booked parcel belonging to the authenticated customer.
 * Uses an atomic conditional update so only 'booked' parcels owned by req.user.id can be cancelled.
 */
exports.cancelParcel = async (req, res, next) => {
  try {
    const { id } = req.params;

    const updatedParcel = await Parcel.findOneAndUpdate(
      { _id: id, customerId: req.user.id, status: 'booked' },
      { $set: { status: 'cancelled' } },
      { returnDocument: 'after', runValidators: true }
    ).populate('originHubId', 'name city pincode');

    if (!updatedParcel) {
      const existing = await Parcel.findById(id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Parcel not found.',
        });
      }

      if (existing.customerId.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only cancel your own parcels.',
        });
      }

      return res.status(409).json({
        success: false,
        message: `Parcel cannot be cancelled because its status is '${existing.status}'.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Parcel cancelled successfully.',
      data: updatedParcel,
    });
  } catch (error) {
    return next(error);
  }
};
