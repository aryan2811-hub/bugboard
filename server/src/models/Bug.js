const mongoose = require('mongoose');

// One bug report. bugKey is the human-friendly id like "BUG-101".
// codeContext stores where in the code the bug lives, and
// fixSummary/fixCommitUrl store the "fix proof" needed to resolve it.
const bugSchema = new mongoose.Schema(
  {
    bugKey: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    stepsToReproduce: { type: String, default: '', trim: true },
    expectedResult: { type: String, default: '', trim: true },
    actualResult: { type: String, default: '', trim: true },
    severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
    priority: { type: String, enum: ['urgent', 'critical', 'high', 'medium', 'low'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'verified'], default: 'open' },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    labels: [{ type: String, trim: true }],
    dueDate: { type: Date, default: null },
    codeContext: {
      repositoryUrl: { type: String, default: '', trim: true },
      affectedFile: { type: String, default: '', trim: true },
      branch: { type: String, default: '', trim: true },
      errorLog: { type: String, default: '', trim: true },
    },
    fixSummary: { type: String, default: '', trim: true },
    fixCommitUrl: { type: String, default: '', trim: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bug', bugSchema);
