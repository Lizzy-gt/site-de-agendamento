const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const appointmentController = require('../controllers/appointmentController');

const router = express.Router();
router.get('/availability', asyncHandler(appointmentController.getAvailability));
router.post('/', asyncHandler(appointmentController.createPublicAppointment));

module.exports = router;
