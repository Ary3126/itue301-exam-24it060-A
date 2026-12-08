const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// TASK 3: Authentication routes (public)
router.post('/register', authController.register);
router.post('/login', authController.login);

module.exports = router;
