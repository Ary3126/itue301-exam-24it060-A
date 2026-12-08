const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const { calculateParcelCharge } = require('../services/chargeService');
const parcelEvents = require('../events/parcelEvents');
const { parcelEvents: legacyEventLog } = require('../services/eventService');

// TASK 4: Forward-only parcel status transition array.
// A transition is allowed only if the requested status index is exactly +1 from current status.
const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

/**
 * TASK 4: Generates a readable, unique parcel tracking ID (SP + timestamp + random 4 digits).
 * @returns {string}
 */
function generateTrackingId() {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `SP${Date.now()}${randomDigits}`;
}

/**
 * TASK 4: Book a new parcel with hub validation, backend charge calculation, and collision-safe trackingId.
 * - Rejects nonexistent or non-operational originHubId with HTTP 400.
 * - Calculates charge strictly on the backend (never trusts client-supplied charge).
 * - Retries trackingId generation if a duplicate trackingId collision occurs.
 */
exports.bookParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.body;
    const effectiveServiceType = serviceType || 'standard';

    if (!originHubId || !destinationCity || weightKg === undefined) {
      return res.status(400).json({
        success: false,
        message: 'originHubId, destinationCity, and weightKg are required.',
      });
    }

    const numericWeight = Number(weightKg);
    if (!Number.isFinite(numericWeight) || numericWeight < 0.1 || numericWeight > 30) {
      return res.status(400).json({
        success: false,
        message: 'weightKg must be a number between 0.1 and 30.',
      });
    }

    if (effectiveServiceType !== 'standard' && effectiveServiceType !== 'express') {
      return res.status(400).json({
        success: false,
        message: 'serviceType must be either standard or express.',
      });
    }

    // TASK 4: Verify originHubId exists and is operational (HTTP 400 if missing or inactive)
    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(400).json({
        success: false,
        message: 'Selected origin hub does not exist.',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Selected origin hub is currently not operational.',
      });
    }

    // Backend-computed charge (ignores any charge sent in req.body)
    const charge = calculateParcelCharge(numericWeight, effectiveServiceType);

    // Retry up to 3 times if a rare trackingId duplicate key (11000) collision occurs
    let parcel;
    for (let attempt = 0; attempt < 3; attempt++) {
      const trackingId = generateTrackingId();
      try {
        parcel = await Parcel.create({
          trackingId,
          customerId: req.user.id,
          originHubId: hub._id,
          destinationCity: String(destinationCity).trim(),
          weightKg: numericWeight,
          serviceType: effectiveServiceType,
          charge,
          status: 'booked',
        });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern?.trackingId && attempt < 2) {
          continue;
        }
        throw err;
      }
    }

    await parcel.populate('originHubId', 'name city');

    // TASK 5: Fetch customer's email and emit 'parcel-booked' without awaiting the 2s notification.
    const customer = await Customer.findById(req.user.id).select('email').lean();
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      customerEmail: customer ? customer.email : '',
    });

    legacyEventLog.emit('parcelBooked', {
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
 * TASK 4: Get parcels belonging only to the authenticated customer.
 * Sorted newest first (createdAt: -1) and populates originHubId with name and city.
 */
exports.getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');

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
 * Track a parcel by its trackingId.
 * Customers may only track their own parcels; agents and admins can track any parcel.
 */
exports.trackParcel = async (req, res, next) => {
  try {
    const { trackingId } = req.params;
    const parcel = await Parcel.findOne({ trackingId: String(trackingId).trim() })
      .populate('originHubId', 'name city')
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
 * List all parcels for delivery agents and admins.
 */
exports.getAllParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .populate('originHubId', 'name city')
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
 * TASK 4: Forward-only parcel status update for delivery agents.
 * Uses FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'] so only
 * index + 1 transitions are permitted atomically. Rejects backward, skipped,
 * same-status, or 'cancelled' transitions with HTTP 400.
 */
exports.updateParcelStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status: newStatus } = req.body;

    const nextIndex = FLOW.indexOf(newStatus);
    if (nextIndex <= 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition target '${newStatus}'. Allowed forward targets: ${FLOW.slice(1).join(', ')}.`,
      });
    }

    const requiredCurrentStatus = FLOW[nextIndex - 1];

    // Atomic conditional update ensures only the exact preceding status can advance
    const updatedParcel = await Parcel.findOneAndUpdate(
      { _id: id, status: requiredCurrentStatus },
      { $set: { status: newStatus } },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email phone');

    if (!updatedParcel) {
      const existing = await Parcel.findById(id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Parcel not found.',
        });
      }

      return res.status(400).json({
        success: false,
        message: `Cannot transition parcel from '${existing.status}' to '${newStatus}'. Forward-only order: ${FLOW.join(' -> ')}.`,
      });
    }

    legacyEventLog.emit('parcelStatusUpdated', {
      trackingId: updatedParcel.trackingId,
      previousStatus: requiredCurrentStatus,
      newStatus: updatedParcel.status,
      updatedBy: req.user.id,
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
 * TASK 4: Cancel a booked parcel belonging to the authenticated customer.
 * Returns 404 if missing, 403 if not owner, and 400 if status is not 'booked'.
 */
exports.cancelParcel = async (req, res, next) => {
  try {
    const { id } = req.params;

    const updatedParcel = await Parcel.findOneAndUpdate(
      { _id: id, customerId: req.user.id, status: 'booked' },
      { $set: { status: 'cancelled' } },
      { returnDocument: 'after', runValidators: true }
    ).populate('originHubId', 'name city');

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

      return res.status(400).json({
        success: false,
        message: `Parcel cannot be cancelled because its status is '${existing.status}'. Only 'booked' parcels can be cancelled.`,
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
