const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const serviceController = require('../controllers/serviceController');

const router = express.Router();
router.get('/', asyncHandler(serviceController.listServices));

module.exports = router;
