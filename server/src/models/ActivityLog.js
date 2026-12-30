const mongoose = require('mongoose');

// One entry in the activity feed, e.g. "Asha changed BUG-101 to resolved".
// `project` is stored on every entry so we can scope the feed to the
// projects a user belongs to. `bug` is null for project-level events.
const activityLogSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    bug: { type: mongoose.Schema.Types.ObjectId, ref: 'Bug', default: null },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ActivityLog', activityLogSchema);
