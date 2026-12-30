// Serializers turn Mongoose documents into the exact JSON shapes the
// frontend expects (id instead of _id, no password hash, computed
// fields like isOverdue). Keeping this in one file means the API
// contract is visible in one place.

function serializeUser(user) {
  if (!user) return null;
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    isDemo: Boolean(user.isDemo),
  };
}

// Small user shape used inside bugs/comments (no email needed there).
function serializePerson(user) {
  if (!user || typeof user !== 'object' || !user.name) return null;
  return { id: String(user._id || user.id), name: user.name, role: user.role };
}

function serializeProject(project, bugCounts) {
  const owner = project.owner;
  return {
    id: String(project._id || project.id),
    name: project.name,
    description: project.description || '',
    repositoryUrl: project.repositoryUrl || '',
    // Owner is a populated user when available, otherwise just the id.
    owner: owner && owner.name ? serializeUser(owner) : String(owner),
    members: (project.members || []).map((member) =>
      member && member.name ? serializeUser(member) : { id: String(member) }
    ),
    createdAt: project.createdAt,
    bugCounts: bugCounts || { total: 0, open: 0 },
  };
}

function isOverdue(bug) {
  // Overdue = past its due date and not yet verified/closed.
  return Boolean(bug.dueDate) && new Date(bug.dueDate) < new Date() && bug.status !== 'verified';
}

function serializeBug(bug) {
  const project = bug.project;
  return {
    id: String(bug._id || bug.id),
    bugKey: bug.bugKey,
    title: bug.title,
    description: bug.description || '',
    stepsToReproduce: bug.stepsToReproduce || '',
    expectedResult: bug.expectedResult || '',
    actualResult: bug.actualResult || '',
    severity: bug.severity,
    priority: bug.priority,
    status: bug.status,
    reporter: serializePerson(bug.reporter),
    assignee: bug.assignee ? serializePerson(bug.assignee) : null,
    project:
      project && project.name
        ? { id: String(project._id || project.id), name: project.name }
        : { id: String(project), name: '' },
    labels: bug.labels || [],
    dueDate: bug.dueDate || null,
    codeContext: {
      repositoryUrl: (bug.codeContext && bug.codeContext.repositoryUrl) || '',
      affectedFile: (bug.codeContext && bug.codeContext.affectedFile) || '',
      branch: (bug.codeContext && bug.codeContext.branch) || '',
      errorLog: (bug.codeContext && bug.codeContext.errorLog) || '',
    },
    fixSummary: bug.fixSummary || '',
    fixCommitUrl: bug.fixCommitUrl || '',
    resolvedBy: bug.resolvedBy ? serializePerson(bug.resolvedBy) || String(bug.resolvedBy._id || bug.resolvedBy) : null,
    resolvedAt: bug.resolvedAt || null,
    isOverdue: isOverdue(bug),
    createdAt: bug.createdAt,
    updatedAt: bug.updatedAt,
  };
}

function serializeComment(comment) {
  return {
    id: String(comment._id || comment.id),
    author: serializePerson(comment.author),
    text: comment.text,
    createdAt: comment.createdAt,
  };
}

function serializeActivity(entry) {
  const actor = entry.actor;
  return {
    id: String(entry._id || entry.id),
    actor:
      actor && actor.name
        ? { id: String(actor._id || actor.id), name: actor.name }
        : { id: String(actor), name: '' },
    action: entry.action,
    message: entry.message,
    bug: entry.bug ? String(entry.bug._id || entry.bug) : null,
    project: entry.project ? String(entry.project._id || entry.project) : null,
    createdAt: entry.createdAt,
  };
}

module.exports = {
  serializeUser,
  serializePerson,
  serializeProject,
  serializeBug,
  serializeComment,
  serializeActivity,
  isOverdue,
};
