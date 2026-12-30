const Bug = require('../models/Bug');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const { serializeBug, serializeActivity, serializeUser, isOverdue } = require('../utils/serializers');
const { getUserProjectIds } = require('../utils/access');

const PRIORITY_WEIGHT = { urgent: 5, critical: 5, high: 4, medium: 3, low: 2 };

// Dashboard numbers, always scoped to projects the user belongs to.
async function getDashboard(req, res) {
  const projectIds = await getUserProjectIds(req.user._id);
  const bugs = await Bug.find({ project: { $in: projectIds } })
    .populate('reporter')
    .populate('assignee')
    .populate('resolvedBy')
    .populate('project', 'name');

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const severityBreakdown = { critical: 0, high: 0, medium: 0, low: 0 };
  const statusBreakdown = { open: 0, in_progress: 0, resolved: 0, verified: 0 };
  let openCritical = 0;
  let resolvedThisWeek = 0;
  let overdue = 0;
  const resolutionHours = [];

  for (const bug of bugs) {
    if (severityBreakdown[bug.severity] !== undefined) severityBreakdown[bug.severity] += 1;
    if (statusBreakdown[bug.status] !== undefined) statusBreakdown[bug.status] += 1;
    if (bug.severity === 'critical' && (bug.status === 'open' || bug.status === 'in_progress')) {
      openCritical += 1;
    }
    if (bug.resolvedAt && bug.resolvedAt >= weekAgo) resolvedThisWeek += 1;
    if (isOverdue(bug)) overdue += 1;
    if (bug.resolvedAt) {
      resolutionHours.push((bug.resolvedAt - bug.createdAt) / (1000 * 60 * 60));
    }
  }

  const avgResolutionHours = resolutionHours.length
    ? Math.round((resolutionHours.reduce((sum, h) => sum + h, 0) / resolutionHours.length) * 10) / 10
    : null;

  const recentActivity = await ActivityLog.find({ project: { $in: projectIds } })
    .populate('actor')
    .sort({ createdAt: -1 })
    .limit(10);

  const myBugs = bugs
    .filter(
      (bug) =>
        bug.assignee && String(bug.assignee._id) === String(req.user._id) && bug.status !== 'verified'
    )
    .sort(
      (a, b) =>
        (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0) ||
        b.createdAt - a.createdAt
    )
    .slice(0, 6);

  res.json({
    kpis: {
      openCritical,
      inProgress: statusBreakdown.in_progress,
      resolvedThisWeek,
      overdue,
    },
    severityBreakdown,
    statusBreakdown,
    recentActivity: recentActivity.map(serializeActivity),
    myBugs: myBugs.map(serializeBug),
    avgResolutionHours,
  });
}

// All users, for the assignee dropdown and team page.
async function listUsers(req, res) {
  const users = await User.find().sort({ name: 1 });
  res.json({
    users: users.map((user) => {
      const { id, name, email, role } = serializeUser(user);
      return { id, name, email, role };
    }),
  });
}

// Activity feed scoped to the user's projects.
async function listActivity(req, res) {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const projectIds = await getUserProjectIds(req.user._id);
  const activity = await ActivityLog.find({ project: { $in: projectIds } })
    .populate('actor')
    .sort({ createdAt: -1 })
    .limit(limit);
  res.json({ activity: activity.map(serializeActivity) });
}

module.exports = { getDashboard, listUsers, listActivity };
