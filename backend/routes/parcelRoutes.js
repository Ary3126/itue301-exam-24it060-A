const express = require('express');
const router = express.Router();
const parcelController = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

// All parcel routes require valid JWT authentication
router.use(authGuard);

// TASK 3: Customer-only parcel booking & personal listing
router.post('/', authorize('customer'), validateParcel, parcelController.bookParcel);
router.get('/my', authorize('customer'), parcelController.getMyParcels);

// TASK 3: Owner-only cancellation
router.patch('/:id/cancel', parcelController.cancelParcel);

// TASK 3: Agent-only status transition
router.patch('/:id/status', authorize('agent'), parcelController.updateParcelStatus);

// Agent/Admin dispatch list and tracking lookup
router.get('/', authorize('agent', 'admin'), parcelController.getAllParcels);
router.get('/:trackingId', parcelController.trackParcel);

module.exports = router;
