const express = require('express');
const router = express.Router();
const parcelController = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

// All parcel routes require valid JWT authentication
router.use(authGuard);

// TASK 2 & TASK 3: Customer parcel booking, personal parcel listing & cancellation
router.post('/', parcelController.bookParcel);
router.get('/my', parcelController.getMyParcels);
router.patch('/:id/cancel', parcelController.cancelParcel);

// TASK 3: Agent/Admin routes for managing parcel deliveries
router.get('/', authorize('agent', 'admin'), parcelController.getAllParcels);
router.patch('/:id/status', authorize('agent', 'admin'), parcelController.updateParcelStatus);

// TASK 2: Track parcel by trackingId (must come after '/my' route)
router.get('/:trackingId', parcelController.trackParcel);

module.exports = router;
