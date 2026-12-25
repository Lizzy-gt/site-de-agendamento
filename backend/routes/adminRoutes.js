const express = require('express');
const rateLimit = require('express-rate-limit');
const asyncHandler = require('../utils/asyncHandler');
const appointmentController = require('../controllers/appointmentController');
const authController = require('../controllers/authController');
const reviewController = require('../controllers/reviewController');
const authRequired = require('../middleware/authRequired');

const router = express.Router();
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitas tentativas de login. Tente novamente mais tarde.' }
});

router.post('/login', loginLimiter, asyncHandler(authController.login));
router.get('/appointments', authRequired, asyncHandler(appointmentController.listAdminAppointments));
router.patch('/appointments/:id/hide', authRequired, asyncHandler(appointmentController.hideAdminAppointment));
router.get('/metrics', authRequired, asyncHandler(appointmentController.getAdminMetrics));
router.get('/reviews', authRequired, asyncHandler(reviewController.listAdminReviews));
router.get('/reviews/:id/photo', authRequired, asyncHandler(reviewController.getAdminReviewPhoto));
router.post('/appointments', authRequired, asyncHandler(appointmentController.createAdminAppointment));
router.patch('/appointments/:id/status', authRequired, asyncHandler(appointmentController.updateAppointmentStatus));
router.patch('/reviews/:id/approval', authRequired, asyncHandler(reviewController.updateReviewApproval));

module.exports = router;
