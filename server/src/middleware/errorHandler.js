// Central error handler: every error leaves the API as { message }
// with a proper HTTP status code, so the frontend has one shape to handle.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Our own errors already carry a status and a friendly message.
  if (err && err.status) {
    return res.status(err.status).json({ message: err.message });
  }
  // Mongoose validation errors -> 400 with the first message.
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    return res.status(400).json({ message: first ? first.message : 'Invalid data.' });
  }
  // Duplicate unique value (e.g. email already registered) -> 409.
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ message: `That ${field} is already in use.` });
  }
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong on the server.' });
}

// Wraps an async controller so thrown errors reach the handler above
// instead of crashing the process (Express 4 does not catch them itself).
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { errorHandler, asyncHandler };
