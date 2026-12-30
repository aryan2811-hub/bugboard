const express = require('express');
const { listUsers } = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();
router.get('/', requireAuth, asyncHandler(listUsers));

module.exports = router;
