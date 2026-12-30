const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../middleware/auth');
const { serializeUser } = require('../utils/serializers');
const { requireFields, validateEmail, validatePassword, validateRole } = require('../utils/validators');

// Demo accounts created by `npm run seed`, one per role.
const DEMO_EMAILS = {
  admin: 'admin@bugboard.demo',
  developer: 'developer@bugboard.demo',
  tester: 'tester@bugboard.demo',
};

async function register(req, res) {
  const { name, email, password, role } = req.body || {};
  requireFields(req.body, ['name', 'email', 'password']);
  validateEmail(email);
  validatePassword(password);
  validateRole(role);

  const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (existing) throw new ApiError(409, 'An account with this email already exists. Please log in.');

  const user = new User({
    name: String(name).trim(),
    email: String(email).toLowerCase().trim(),
    role: role || 'tester',
    isDemo: false,
  });
  await user.setPassword(password); // stores only the bcrypt hash
  await user.save();

  res.status(201).json({ token: signToken(user), user: serializeUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  requireFields(req.body, ['email', 'password']);

  // passwordHash is hidden by default (select: false), so ask for it here.
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+passwordHash');
  if (!user || !(await user.checkPassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }
  res.json({ token: signToken(user), user: serializeUser(user) });
}

// One-click demo login for the presentation: pick a role, get that
// seeded demo account. No password needed because demo data is sample data.
async function demoLogin(req, res) {
  const { role } = req.body || {};
  requireFields(req.body, ['role']);
  validateRole(role);

  const user = await User.findOne({ email: DEMO_EMAILS[role], isDemo: true });
  if (!user) {
    throw new ApiError(404, 'Demo account not found. Please run "npm run seed" on the server first.');
  }
  res.json({ token: signToken(user), user: serializeUser(user) });
}

async function me(req, res) {
  res.json({ user: serializeUser(req.user) });
}

module.exports = { register, login, demoLogin, me, DEMO_EMAILS };
