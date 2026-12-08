const express = require('express');
const router = express.Router();
const hubController = require('../controllers/hubController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

// TASK 4: Hub routes (GET is cached with node-cache; POST/PATCH require admin role)
router.get('/', hubController.getHubs);
router.post('/', authGuard, authorize('admin'), hubController.createHub);
router.patch('/:id', authGuard, authorize('admin'), hubController.updateHub);

module.exports = router;
