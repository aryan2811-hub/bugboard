const ActivityLog = require('../models/ActivityLog');

// Write one activity-feed entry. Kept tiny on purpose: controllers call
// this after every important change (bug created, status changed, ...).
async function logActivity({ project, bug = null, actor, action, message }) {
  return ActivityLog.create({ project, bug, actor, action, message });
}

module.exports = { logActivity };
