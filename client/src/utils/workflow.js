// The bug workflow, mirrored from the backend so the UI only offers moves
// that are valid. The backend still enforces these rules on every request.

export const STATUSES = ['open', 'in_progress', 'resolved', 'verified'];

export const STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  verified: 'Verified',
};

export const SEVERITIES = ['critical', 'high', 'medium', 'low'];

export const SEVERITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

// Which statuses a bug may move to from its current status.
export const TRANSITIONS = {
  open: ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved: ['verified', 'open'], // verify, or reopen
  verified: ['open'], // reopen
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

// Human label for an action button, e.g. resolved -> open reads "Reopen".
export function transitionLabel(from, to) {
  if (to === 'open' && (from === 'resolved' || from === 'verified')) return 'Reopen';
  if (to === 'in_progress') return 'Start progress';
  if (to === 'resolved') return 'Resolve with fix proof';
  if (to === 'verified') return 'Verify fix';
  if (to === 'open') return 'Move back to Open';
  return STATUS_LABELS[to] || to;
}

// Verify is only for tester/admin, and never for the person who fixed it.
// We approximate "the fixer" with the assignee; the backend has the final say.
export function canVerify(bug, user) {
  if (!bug || !user) return false;
  if (bug.status !== 'resolved') return false;
  if (!['tester', 'admin'].includes(user.role)) return false;
  if (bug.assignee && bug.assignee.id === user.id) return false;
  return true;
}
