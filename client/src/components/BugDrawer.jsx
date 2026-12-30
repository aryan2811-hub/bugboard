import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { canTransition, canVerify, transitionLabel, TRANSITIONS } from '../utils/workflow.js';
import { capitalise, formatDate, formatDateTime, timeAgo } from '../utils/format.js';
import { Avatar, ErrorState, SeverityPill, Skeleton, StatusPill } from './ui.jsx';
import BugFormModal from './BugFormModal.jsx';
import FixProofModal from './FixProofModal.jsx';

// Right-side detail panel for one bug: full fields, code context, fix proof,
// comments, activity, and only the workflow actions that are valid next.
export default function BugDrawer({ bugId, onClose, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [bug, setBug] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [commentText, setCommentText] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [resolving, setResolving] = useState(false);

  const load = useCallback(() => {
    setError('');
    api
      .getBug(bugId)
      .then((data) => {
        setBug(data.bug);
        setComments(data.comments || []);
        setActivity(data.activity || []);
      })
      .catch((err) => setError(err.message));
  }, [bugId]);

  useEffect(load, [load]);

  // Escape closes the drawer.
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const moveStatus = async (nextStatus) => {
    if (nextStatus === 'resolved') {
      setResolving(true);
      return;
    }
    setBusy(true);
    try {
      const { bug: updated } = await api.updateBugStatus(bug.id, { status: nextStatus });
      setBug(updated);
      toast.success(`${bug.bugKey} moved to ${updated.status.replace('_', ' ')}.`);
      window.dispatchEvent(new Event('bugboard:bugs-changed'));
      onChanged?.(updated);
      load(); // refresh activity timeline
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      await api.addComment(bug.id, commentText.trim());
      setCommentText('');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Valid next actions; Verify is hidden unless this user may plausibly verify.
  const nextActions = bug
    ? (TRANSITIONS[bug.status] || []).filter(
        (next) => next !== 'verified' || canVerify(bug, user),
      )
    : [];

  return (
    <div className="overlay overlay-right" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Bug details">
        <div className="drawer-head">
          <span className="mono bug-key">{bug?.bugKey || '…'}</span>
          <div className="drawer-head-actions">
            {bug && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}
        {!bug && !error && <Skeleton rows={6} />}

        {bug && (
          <div className="drawer-body">
            <h2 className="drawer-title">{bug.title}</h2>
            <div className="pill-row">
              <StatusPill status={bug.status} />
              <SeverityPill severity={bug.severity} />
              <span className="pill pill-neutral">Priority: {capitalise(bug.priority || 'medium')}</span>
              {bug.isOverdue && <span className="pill pill-overdue">Overdue</span>}
            </div>

            {nextActions.length > 0 && (
              <div className="action-row">
                {nextActions.map((next) => (
                  <button
                    key={next}
                    type="button"
                    className={next === 'resolved' || next === 'verified' ? 'btn btn-primary' : 'btn btn-ghost'}
                    disabled={busy || !canTransition(bug.status, next)}
                    onClick={() => moveStatus(next)}
                  >
                    {transitionLabel(bug.status, next)}
                  </button>
                ))}
              </div>
            )}

            <dl className="detail-grid">
              <div><dt>Project</dt><dd>{bug.project?.name || '—'}</dd></div>
              <div>
                <dt>Reporter</dt>
                <dd className="person"><Avatar name={bug.reporter?.name} size="sm" /> {bug.reporter?.name || '—'}</dd>
              </div>
              <div>
                <dt>Assignee</dt>
                <dd className="person">
                  {bug.assignee ? <><Avatar name={bug.assignee.name} size="sm" /> {bug.assignee.name}</> : 'Unassigned'}
                </dd>
              </div>
              <div><dt>Due date</dt><dd>{formatDate(bug.dueDate)}</dd></div>
              <div><dt>Created</dt><dd>{formatDateTime(bug.createdAt)}</dd></div>
              <div><dt>Updated</dt><dd>{formatDateTime(bug.updatedAt)}</dd></div>
              {bug.labels?.length > 0 && (
                <div className="detail-wide">
                  <dt>Labels</dt>
                  <dd className="pill-row">
                    {bug.labels.map((label) => <span key={label} className="pill pill-neutral">{label}</span>)}
                  </dd>
                </div>
              )}
            </dl>

            <Section title="Description" text={bug.description} />
            <Section title="Steps to reproduce" text={bug.stepsToReproduce} />
            <div className="two-col">
              <Section title="Expected result" text={bug.expectedResult} />
              <Section title="Actual result" text={bug.actualResult} />
            </div>

            {(bug.codeContext?.repositoryUrl || bug.codeContext?.affectedFile ||
              bug.codeContext?.branch || bug.codeContext?.errorLog) && (
              <section className="drawer-section">
                <h3>Code context</h3>
                <dl className="detail-grid">
                  {bug.codeContext.repositoryUrl && (
                    <div className="detail-wide">
                      <dt>Repository</dt>
                      <dd>
                        <a href={bug.codeContext.repositoryUrl} target="_blank" rel="noreferrer">
                          {bug.codeContext.repositoryUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                  {bug.codeContext.affectedFile && (
                    <div><dt>Affected file</dt><dd className="mono">{bug.codeContext.affectedFile}</dd></div>
                  )}
                  {bug.codeContext.branch && (
                    <div><dt>Branch</dt><dd className="mono">{bug.codeContext.branch}</dd></div>
                  )}
                </dl>
                {bug.codeContext.errorLog && <pre className="error-log">{bug.codeContext.errorLog}</pre>}
              </section>
            )}

            {(bug.fixSummary || bug.fixCommitUrl) && (
              <section className="drawer-section fix-proof">
                <h3>Fix proof</h3>
                {bug.fixSummary && <p>{bug.fixSummary}</p>}
                {bug.fixCommitUrl && (
                  <p>
                    <a href={bug.fixCommitUrl} target="_blank" rel="noreferrer">
                      View fix commit ↗
                    </a>
                  </p>
                )}
                {bug.resolvedAt && <p className="muted">Resolved {formatDateTime(bug.resolvedAt)}</p>}
              </section>
            )}

            <section className="drawer-section">
              <h3>Comments ({comments.length})</h3>
              {comments.length === 0 && <p className="muted">No comments yet. Start the discussion below.</p>}
              <ul className="comment-list">
                {comments.map((comment) => (
                  <li key={comment.id}>
                    <Avatar name={comment.author?.name} size="sm" />
                    <div>
                      <strong>{comment.author?.name}</strong>{' '}
                      <span className="muted">{timeAgo(comment.createdAt)}</span>
                      <p>{comment.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <form onSubmit={submitComment} className="comment-form">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Add a comment…"
                />
                <button type="submit" className="btn btn-primary" disabled={busy || !commentText.trim()}>
                  Comment
                </button>
              </form>
            </section>

            <section className="drawer-section">
              <h3>Activity</h3>
              {activity.length === 0 && <p className="muted">No activity recorded yet.</p>}
              <ul className="timeline">
                {activity.map((item) => (
                  <li key={item.id}>
                    <span className="timeline-dot" aria-hidden="true" />
                    <div>
                      <p>{item.message}</p>
                      <span className="muted">{item.actor?.name} · {timeAgo(item.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </aside>

      {editing && bug && (
        <BugFormModal
          bug={bug}
          onClose={() => setEditing(false)}
          onSaved={() => { load(); onChanged?.(); }}
        />
      )}
      {resolving && bug && (
        <FixProofModal
          bug={bug}
          onClose={() => setResolving(false)}
          onResolved={() => { load(); onChanged?.(); }}
        />
      )}
    </div>
  );
}

function Section({ title, text }) {
  if (!text) return null;
  return (
    <section className="drawer-section">
      <h3>{title}</h3>
      <p className="pre-wrap">{text}</p>
    </section>
  );
}
