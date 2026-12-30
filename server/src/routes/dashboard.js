const express = require('express');
const { getDashboard } = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.get('/', requireAuth, asyncHandler(getDashboard));

module.exports = router;
