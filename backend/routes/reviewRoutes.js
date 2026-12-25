const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const reviewController = require('../controllers/reviewController');
const uploadReviewPhoto = require('../middleware/reviewPhotoUpload');

const router = express.Router();
router.get('/', asyncHandler(reviewController.listReviews));
router.get('/:id/photo', asyncHandler(reviewController.getApprovedReviewPhoto));
router.post('/', uploadReviewPhoto, asyncHandler(reviewController.createReview));

module.exports = router;
