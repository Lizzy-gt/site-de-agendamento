const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const healthController = require('../controllers/healthController');
const appointmentRoutes = require('./appointmentRoutes');
const adminRoutes = require('./adminRoutes');
const reviewRoutes = require('./reviewRoutes');
const serviceRoutes = require('./serviceRoutes');

const router = express.Router();

router.get('/health', asyncHandler(healthController.getHealth));
router.use('/services', serviceRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/reviews', reviewRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
