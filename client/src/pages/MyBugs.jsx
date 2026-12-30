import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { STATUSES, STATUS_LABELS } from '../utils/workflow.js';
import { capitalise, formatDate } from '../utils/format.js';
import { EmptyState, ErrorState, SeverityPill, Skeleton, StatusPill } from '../components/ui.jsx';
import BugDrawer from '../components/BugDrawer.jsx';

// Bugs assigned to the logged-in user (mine=true), filterable by status.
export default function MyBugs() {
  const [bugs, setBugs] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBugId, setSelectedBugId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .getBugs({ mine: true, status, sort: 'priority', limit: 100 })
      .then((data) => setBugs(data.bugs || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener('bugboard:bugs-changed', load);
    return () => window.removeEventListener('bugboard:bugs-changed', load);
  }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My Bugs</h1>
          <p className="muted">Everything assigned to you, highest priority first.</p>
        </div>
        <label className="inline-filter">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>{STATUS_LABELS[option]}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <Skeleton rows={4} />}
      {!loading && !error && bugs.length === 0 && (
        <EmptyState title="No bugs assigned to you" message="When a bug is assigned to you, it will appear here." />
      )}

      {!loading && bugs.length > 0 && (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Key</th><th>Title</th><th>Project</th><th>Severity</th>
                <th>Priority</th><th>Status</th><th>Due</th>
              </tr>
            </thead>
            <tbody>
              {bugs.map((bug) => (
                <tr key={bug.id} onClick={() => setSelectedBugId(bug.id)} className="clickable-row">
                  <td className="mono bug-key">{bug.bugKey}</td>
                  <td>
                    {bug.title}
                    {bug.isOverdue && <> <span className="pill pill-overdue">Overdue</span></>}
                  </td>
                  <td>{bug.project?.name || '—'}</td>
                  <td><SeverityPill severity={bug.severity} /></td>
                  <td>{capitalise(bug.priority || 'medium')}</td>
                  <td><StatusPill status={bug.status} /></td>
                  <td>{formatDate(bug.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedBugId && (
        <BugDrawer bugId={selectedBugId} onClose={() => setSelectedBugId(null)} onChanged={load} />
      )}
    </>
  );
}
