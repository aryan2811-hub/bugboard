const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const { asyncHandler } = require('../middleware/errorHandler');
const { seedDemoData } = require('../seed');

const router = express.Router();

// One-time production seed endpoint. It exists only while SEED_SECRET is set
// in the deployment environment; after seeding, remove that variable and
// redeploy so this route returns 404. The secret is sent in a header, never
// in the URL, and is compared in constant time.
const seedLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many seed attempts. Please try again later.' },
});

function hasValidSeedSecret(req) {
  const expected = process.env.SEED_SECRET || '';
  const supplied = req.get('x-seed-secret') || '';
  if (!expected || !supplied) return false;

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return (
    expectedBuffer.length === suppliedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)
  );
}

router.post(
  '/seed',
  seedLimiter,
  asyncHandler(async (req, res) => {
    if (!process.env.SEED_SECRET) {
      throw new ApiError(404, 'Route not found.');
    }
    if (!hasValidSeedSecret(req)) {
      throw new ApiError(403, 'Invalid seed secret.');
    }

    const { projects, bugs } = await seedDemoData();
    res.status(201).json({
      message: 'Seed complete.',
      demoUsers: 3,
      sampleProjects: projects.length,
      sampleBugs: bugs.length,
    });
  })
);

module.exports = router;
