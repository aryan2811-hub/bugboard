// Manual request validation. We validate by hand (instead of a library)
// so every rule is visible and easy to explain in the presentation.
// Each helper throws an ApiError with status 400 when input is bad.

const ApiError = require('./ApiError');

const ROLES = ['admin', 'developer', 'tester'];
const SEVERITIES = ['critical', 'high', 'medium', 'low'];
// Priority accepts the same scale, plus "urgent" as a synonym for critical.
const PRIORITIES = ['urgent', 'critical', 'high', 'medium', 'low'];

function requireFields(body, fields) {
  for (const field of fields) {
    const value = body ? body[field] : undefined;
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
      throw new ApiError(400, `Field "${field}" is required.`);
    }
  }
}

function validateEmail(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim())) {
    throw new ApiError(400, 'Please provide a valid email address.');
  }
}

function validatePassword(password) {
  if (!password || String(password).length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters long.');
  }
}

function validateRole(role) {
  if (role !== undefined && !ROLES.includes(role)) {
    throw new ApiError(400, `Role must be one of: ${ROLES.join(', ')}.`);
  }
}

function validateSeverity(severity) {
  if (severity !== undefined && !SEVERITIES.includes(severity)) {
    throw new ApiError(400, `Severity must be one of: ${SEVERITIES.join(', ')}.`);
  }
}

function validatePriority(priority) {
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    throw new ApiError(400, `Priority must be one of: ${PRIORITIES.join(', ')}.`);
  }
}

// Labels may arrive as an array or a comma-separated string; store an array.
function normalizeLabels(labels) {
  if (labels === undefined || labels === null) return undefined;
  const list = Array.isArray(labels) ? labels : String(labels).split(',');
  return list.map((label) => String(label).trim()).filter(Boolean).slice(0, 10);
}

function parseDate(value, field) {
  if (value === undefined || value === null || value === '') return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `Field "${field}" must be a valid date.`);
  }
  return date;
}

module.exports = {
  ROLES,
  SEVERITIES,
  PRIORITIES,
  requireFields,
  validateEmail,
  validatePassword,
  validateRole,
  validateSeverity,
  validatePriority,
  normalizeLabels,
  parseDate,
};
