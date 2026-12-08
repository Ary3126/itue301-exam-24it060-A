const express = require('express');
const router = express.Router();
const hubController = require('../controllers/hubController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

// TASK 3: Hub endpoints
// GET /api/v1/hubs -> Public
router.get('/', hubController.getHubs);

// PATCH /api/v1/hubs/:id -> Agent only (toggles isOperational)
router.patch('/:id', authGuard, authorize('agent'), hubController.toggleHubOperational);

// Admin hub creation endpoint
router.post('/', authGuard, authorize('admin'), hubController.createHub);

module.exports = router;
