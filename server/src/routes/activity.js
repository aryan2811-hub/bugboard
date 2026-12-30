const express = require('express');
const { listActivity } = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.get('/', requireAuth, asyncHandler(listActivity));

module.exports = router;
