const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { nextBugKey } = require('../models/Counter');
const { serializeBug, serializeComment, serializeActivity } = require('../utils/serializers');
const {
  requireFields,
  validateSeverity,
  validatePriority,
  normalizeLabels,
  parseDate,
} = require('../utils/validators');
const { getMemberProject, getUserProjectIds, isValidId, isMember } = require('../utils/access');
const { findDuplicates } = require('../utils/duplicate');
const { checkTransition, STATUSES } = require('../utils/workflow');
const { logActivity } = require('../utils/activity');

const PRIORITY_WEIGHT = { urgent: 5, critical: 5, high: 4, medium: 3, low: 2 };

// Always return bugs with reporter/assignee/project filled in.
function populateBug(query) {
  return query
    .populate('reporter')
    .populate('assignee')
    .populate('resolvedBy')
    .populate('project', 'name');
}

async function loadBugForUser(bugId, user) {
  if (!isValidId(bugId)) throw new ApiError(404, 'Bug not found.');
  const bug = await Bug.findById(bugId);
  if (!bug) throw new ApiError(404, 'Bug not found.');
  // Reuses the project membership check: non-members get 403.
  await getMemberProject(bug.project, user);
  return bug;
}

// The assignee must exist and belong to the project.
async function resolveAssignee(assigneeId, project) {
  if (assigneeId === undefined) return undefined;
  if (assigneeId === null || assigneeId === '') return null;
  if (!isValidId(assigneeId)) throw new ApiError(400, 'Invalid assigneeId.');
  const assignee = await User.findById(assigneeId);
  if (!assignee) throw new ApiError(404, 'Assignee user not found.');
  if (!isMember(project, assignee._id)) {
    throw new ApiError(400, 'Assignee must be a member of this project.');
  }
  return assignee;
}

function cleanCodeContext(codeContext, fallbackRepoUrl) {
  const ctx = codeContext || {};
  return {
    repositoryUrl: ctx.repositoryUrl || fallbackRepoUrl || '',
    affectedFile: ctx.affectedFile || '',
    branch: ctx.branch || '',
    errorLog: ctx.errorLog || '',
  };
}

async function listBugs(req, res) {
  const { project, status, severity, assignee, mine, search, sort } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  // Scope: only bugs in projects the user belongs to.
  const myProjectIds = await getUserProjectIds(req.user._id);
  const filter = { project: { $in: myProjectIds } };

  if (project) {
    // Asking for one project still respects membership.
    const memberProject = await getMemberProject(project, req.user);
    filter.project = memberProject._id;
  }
  if (status) {
    if (!STATUSES.includes(status)) throw new ApiError(400, `Invalid status "${status}".`);
    filter.status = status;
  }
  if (severity) {
    validateSeverity(severity);
    filter.severity = severity;
  }
  if (assignee) {
    if (!isValidId(assignee)) throw new ApiError(400, 'Invalid assignee id.');
    filter.assignee = assignee;
  }
  if (mine === 'true') filter.assignee = req.user._id;
  if (search) {
    // Escape regex characters so a search like "a+b" is treated as text.
    const safe = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(safe, 'i');
    filter.$or = [{ title: pattern }, { description: pattern }, { bugKey: pattern }];
  }

  let bugs = await populateBug(Bug.find(filter));

  // Sorting in code keeps "priority" simple: urgent first, then newest.
  if (sort === 'due') {
    bugs.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1; // no due date goes last
      if (!b.dueDate) return -1;
      return a.dueDate - b.dueDate;
    });
  } else if (sort === 'newest') {
    bugs.sort((a, b) => b.createdAt - a.createdAt);
  } else {
    // Default: priority.
    bugs.sort(
      (a, b) =>
        (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0) ||
        b.createdAt - a.createdAt
    );
  }

  const total = bugs.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const pageBugs = bugs.slice((page - 1) * limit, page * limit);
  res.json({ bugs: pageBugs.map(serializeBug), total, page, pages });
}

async function createBug(req, res) {
  const body = req.body || {};
  requireFields(body, ['projectId', 'title']);
  validateSeverity(body.severity);
  validatePriority(body.priority);

  const project = await getMemberProject(body.projectId, req.user);
  const assignee = await resolveAssignee(body.assigneeId, project);

  // Duplicate check: similar titles in the same project warn first.
  // The frontend can resend with confirmDuplicate: true to proceed.
  if (!body.confirmDuplicate) {
    const existing = await Bug.find({ project: project._id }).select('bugKey title status');
    const duplicates = findDuplicates(body.title, existing);
    if (duplicates.length > 0) {
      return res.status(409).json({
        code: 'DUPLICATE_WARNING',
        message: 'A similar bug may already exist in this project. Review it, or confirm to create anyway.',
        duplicates: duplicates.map((bug) => ({
          id: String(bug._id),
          bugKey: bug.bugKey,
          title: bug.title,
          status: bug.status,
        })),
      });
    }
  }

  const bug = await Bug.create({
    bugKey: await nextBugKey(),
    title: String(body.title).trim(),
    description: body.description || '',
    stepsToReproduce: body.stepsToReproduce || '',
    expectedResult: body.expectedResult || '',
    actualResult: body.actualResult || '',
    severity: body.severity || 'medium',
    priority: body.priority || 'medium',
    status: 'open',
    reporter: req.user._id,
    assignee: assignee ? assignee._id : null,
    project: project._id,
    labels: normalizeLabels(body.labels) || [],
    dueDate: parseDate(body.dueDate, 'dueDate') || null,
    codeContext: cleanCodeContext(body.codeContext, project.repositoryUrl),
  });

  await logActivity({
    project: project._id,
    bug: bug._id,
    actor: req.user._id,
    action: 'bug_created',
    message: `${req.user.name} created ${bug.bugKey}: ${bug.title}`,
  });
  if (assignee) {
    await logActivity({
      project: project._id,
      bug: bug._id,
      actor: req.user._id,
      action: 'assigned',
      message: `${req.user.name} assigned ${bug.bugKey} to ${assignee.name}`,
    });
  }

  const populated = await populateBug(Bug.findById(bug._id));
  res.status(201).json({ bug: serializeBug(populated) });
}

async function getBug(req, res) {
  const bug = await loadBugForUser(req.params.id, req.user);
  const populated = await populateBug(Bug.findById(bug._id));
  const comments = await Comment.find({ bug: bug._id }).populate('author').sort({ createdAt: 1 });
  const activity = await ActivityLog.find({ bug: bug._id }).populate('actor').sort({ createdAt: -1 });
  res.json({
    bug: serializeBug(populated),
    comments: comments.map(serializeComment),
    activity: activity.map(serializeActivity),
  });
}

async function updateBug(req, res) {
  const bug = await loadBugForUser(req.params.id, req.user);
  const project = await getMemberProject(bug.project, req.user);
  const body = req.body || {};
  validateSeverity(body.severity);
  validatePriority(body.priority);

  const editable = [
    'title', 'description', 'stepsToReproduce', 'expectedResult', 'actualResult',
    'severity', 'priority', 'fixSummary', 'fixCommitUrl',
  ];
  for (const field of editable) {
    if (body[field] !== undefined) bug[field] = body[field];
  }
  if (body.title !== undefined && !String(body.title).trim()) {
    throw new ApiError(400, 'Bug title cannot be empty.');
  }
  if (body.labels !== undefined) bug.labels = normalizeLabels(body.labels);
  if (body.dueDate !== undefined) bug.dueDate = parseDate(body.dueDate, 'dueDate') || null;
  if (body.codeContext !== undefined) {
    bug.codeContext = cleanCodeContext({ ...bug.codeContext.toObject(), ...body.codeContext }, project.repositoryUrl);
  }

  // Assignment change gets its own activity entry.
  let newAssignee;
  if (body.assigneeId !== undefined) {
    newAssignee = await resolveAssignee(body.assigneeId, project);
    const oldId = bug.assignee ? String(bug.assignee) : null;
    const newId = newAssignee ? String(newAssignee._id) : null;
    bug.assignee = newId;
    if (oldId !== newId) {
      await bug.save();
      await logActivity({
        project: project._id,
        bug: bug._id,
        actor: req.user._id,
        action: 'assigned',
        message: newAssignee
          ? `${req.user.name} assigned ${bug.bugKey} to ${newAssignee.name}`
          : `${req.user.name} unassigned ${bug.bugKey}`,
      });
      const populated = await populateBug(Bug.findById(bug._id));
      return res.json({ bug: serializeBug(populated) });
    }
  }

  await bug.save();
  const populated = await populateBug(Bug.findById(bug._id));
  res.json({ bug: serializeBug(populated) });
}

async function changeStatus(req, res) {
  const bug = await loadBugForUser(req.params.id, req.user);
  const { status, fixSummary, fixCommitUrl } = req.body || {};
  requireFields(req.body, ['status']);

  // All workflow + role rules live in utils/workflow.js.
  const result = checkTransition({
    from: bug.status,
    to: status,
    user: req.user,
    bug,
    fixSummary,
    fixCommitUrl,
  });
  if (!result.ok) throw new ApiError(result.status, result.message);

  const from = bug.status;
  bug.status = status;
  if (status === 'resolved') {
    bug.fixSummary = fixSummary;
    bug.fixCommitUrl = fixCommitUrl;
    bug.resolvedBy = req.user._id;
    bug.resolvedAt = new Date();
  }
  if (status === 'open' && (from === 'resolved' || from === 'verified')) {
    // Reopened: the old fix proof stays for history, but the bug is
    // no longer counted as resolved.
    bug.resolvedAt = null;
    bug.resolvedBy = null;
  }
  await bug.save();

  await logActivity({
    project: bug.project,
    bug: bug._id,
    actor: req.user._id,
    action: 'status_changed',
    message: `${req.user.name} moved ${bug.bugKey} from ${from} to ${status}`,
  });

  const populated = await populateBug(Bug.findById(bug._id));
  res.json({ bug: serializeBug(populated) });
}

async function addComment(req, res) {
  const bug = await loadBugForUser(req.params.id, req.user);
  requireFields(req.body, ['text']);

  const comment = await Comment.create({
    bug: bug._id,
    author: req.user._id,
    text: String(req.body.text).trim(),
  });
  await logActivity({
    project: bug.project,
    bug: bug._id,
    actor: req.user._id,
    action: 'comment_added',
    message: `${req.user.name} commented on ${bug.bugKey}`,
  });

  const populated = await Comment.findById(comment._id).populate('author');
  res.status(201).json({ comment: serializeComment(populated) });
}

module.exports = { listBugs, createBug, getBug, updateBug, changeStatus, addComment };
