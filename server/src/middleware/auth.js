const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

// Create a signed JWT for a user. The token carries only the user id;
// role etc. are always read fresh from the database.
function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Protect a route: the request must carry "Authorization: Bearer <token>".
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new ApiError(401, 'Please log in to continue.');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      throw new ApiError(401, 'Your session has expired. Please log in again.');
    }

    const user = await User.findById(payload.sub);
    if (!user) throw new ApiError(401, 'Account no longer exists. Please log in again.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { signToken, requireAuth };
