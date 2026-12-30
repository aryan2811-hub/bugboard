// The bug workflow: a simple state machine plus role rules.
// This file is pure logic (no database), so it is easy to unit test
// and easy to explain: "a bug can only move along these arrows".
//
//   open -> in_progress -> resolved -> verified
//              ^    |           |          |
//              |    v           v          v
//              +-- open <---- open <---- open   (reopen)
//
// Extra rules:
// - Resolving needs fix proof: a fix summary AND a fix commit URL,
//   and only a developer or admin can resolve.
// - Verifying is done by a tester or admin, and never by the person
//   who was assigned the bug or who resolved it (no self-verification).
// - Reopening a resolved/verified bug is tester/admin only.
// - Starting work (open -> in_progress) is the assignee, a developer,
//   or an admin.

const STATUSES = ['open', 'in_progress', 'resolved', 'verified'];

const ALLOWED_TRANSITIONS = {
  open: ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved: ['verified', 'open'],
  verified: ['open'],
};

function idOf(value) {
  if (!value) return null;
  // Works for a plain id, a Mongoose ObjectId, or a populated document.
  return String(value._id || value.id || value);
}

/**
 * Check one status change.
 * @returns {{ok:true} | {ok:false, status:number, message:string}}
 */
function checkTransition({ from, to, user, bug, fixSummary, fixCommitUrl }) {
  if (!STATUSES.includes(to)) {
    return { ok: false, status: 400, message: `Invalid status "${to}". Use one of: ${STATUSES.join(', ')}.` };
  }
  if (from === to) {
    return { ok: false, status: 400, message: `Bug is already "${to}".` };
  }
  const allowed = ALLOWED_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    return {
      ok: false,
      status: 400,
      message: `Cannot move a bug from "${from}" to "${to}". Allowed next steps: ${allowed.join(', ') || 'none'}.`,
    };
  }

  const role = user.role;
  const userId = idOf(user);

  // Start work: assignee, any developer, or admin.
  if (from === 'open' && to === 'in_progress') {
    const isAssignee = bug && idOf(bug.assignee) === userId;
    if (!isAssignee && role !== 'developer' && role !== 'admin') {
      return { ok: false, status: 403, message: 'Only the assignee, a developer, or an admin can start work on this bug.' };
    }
  }

  // Move back to open from in_progress: same people who can start it.
  if (from === 'in_progress' && to === 'open') {
    const isAssignee = bug && idOf(bug.assignee) === userId;
    if (!isAssignee && role !== 'developer' && role !== 'admin') {
      return { ok: false, status: 403, message: 'Only the assignee, a developer, or an admin can move this bug back to open.' };
    }
  }

  // Resolve: developer/admin only, and fix proof is compulsory.
  if (to === 'resolved') {
    if (role !== 'developer' && role !== 'admin') {
      return { ok: false, status: 403, message: 'Only a developer or admin can resolve a bug.' };
    }
    // Proof must be sent with this resolve request, so a reopened bug
    // cannot be re-resolved on stale proof from an earlier fix.
    const summary = fixSummary;
    const commit = fixCommitUrl;
    if (!summary || !String(summary).trim() || !commit || !String(commit).trim()) {
      return {
        ok: false,
        status: 400,
        message: 'Fix proof is required to resolve: provide both fixSummary and fixCommitUrl.',
      };
    }
  }

  // Verify: tester/admin only, and never your own fix.
  if (to === 'verified') {
    if (role !== 'tester' && role !== 'admin') {
      return { ok: false, status: 403, message: 'Only a tester or admin can verify a fix. A developer cannot verify their own fix.' };
    }
    if (bug && (idOf(bug.assignee) === userId || idOf(bug.resolvedBy) === userId)) {
      return { ok: false, status: 403, message: 'You cannot verify your own fix. Another tester or admin must verify this bug.' };
    }
  }

  // Reopen a resolved/verified bug: tester/admin only.
  if (to === 'open' && (from === 'resolved' || from === 'verified')) {
    if (role !== 'tester' && role !== 'admin') {
      return { ok: false, status: 403, message: 'Only a tester or admin can reopen a resolved or verified bug.' };
    }
  }

  return { ok: true };
}

module.exports = { STATUSES, ALLOWED_TRANSITIONS, checkTransition };
