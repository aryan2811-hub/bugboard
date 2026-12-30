const express = require('express');
const rateLimit = require('express-rate-limit');
const { register, login, demoLogin, me } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Slow down password guessing: max 100 auth attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

router.post('/register', authLimiter, asyncHandler(register));
router.post('/login', authLimiter, asyncHandler(login));
router.post('/demo', authLimiter, asyncHandler(demoLogin));
router.get('/me', requireAuth, asyncHandler(me));

module.exports = router;
