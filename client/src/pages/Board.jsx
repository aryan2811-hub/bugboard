import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { canTransition, canVerify, SEVERITIES, SEVERITY_LABELS, STATUSES, STATUS_LABELS } from '../utils/workflow.js';
import { capitalise, formatDate } from '../utils/format.js';
import { Avatar, EmptyState, ErrorState, SeverityPill, Skeleton } from '../components/ui.jsx';
import BugDrawer from '../components/BugDrawer.jsx';
import FixProofModal from '../components/FixProofModal.jsx';

// Kanban board: 4 status columns, filters, HTML5 drag-and-drop.
// We fetch limit=100 by default (enough for a campus/demo workspace) and
// offer "Load more" when the backend reports a bigger total.
export default function Board() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [bugs, setBugs] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(100);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedBugId, setSelectedBugId] = useState(null);
  const [resolvingBug, setResolvingBug] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState('');

  const filters = {
    project: searchParams.get('project') || '',
    severity: searchParams.get('severity') || '',
    assignee: searchParams.get('assignee') || '',
    sort: searchParams.get('sort') || 'priority',
    search: searchParams.get('search') || '',
  };

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .getBugs({ ...filters, page: 1, limit })
      .then((data) => {
        setBugs(data.bugs || []);
        setTotal(data.total ?? (data.bugs || []).length);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
    // filters is rebuilt each render; its values are the real dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.project, filters.severity, filters.assignee, filters.sort, filters.search, limit]);

  useEffect(load, [load]);
  useEffect(() => {
    api.getProjects().then(({ projects: list }) => setProjects(list)).catch(() => {});
    api.getUsers().then(({ users: list }) => setUsers(list)).catch(() => {});
  }, []);
  useEffect(() => {
    window.addEventListener('bugboard:bugs-changed', load);
    return () => window.removeEventListener('bugboard:bugs-changed', load);
  }, [load]);

  // Move a bug to a new status (shared by drag-and-drop and the dropdown).
  const moveBug = async (bug, nextStatus) => {
    if (bug.status === nextStatus) return;
    if (!canTransition(bug.status, nextStatus)) {
      toast.error(
        `${bug.bugKey} cannot move from ${STATUS_LABELS[bug.status]} to ${STATUS_LABELS[nextStatus]}.`,
      );
      return;
    }
    if (nextStatus === 'verified' && !canVerify(bug, user)) {
      toast.error('Only a tester or admin who did not fix this bug can verify it.');
      return;
    }
    if (nextStatus === 'resolved') {
      setResolvingBug(bug); // fix proof first, then PATCH inside the modal
      return;
    }
    // Optimistic update: move the card now, revert if the backend refuses.
    const previous = bugs;
    setBugs((current) =>
      current.map((item) => (item.id === bug.id ? { ...item, status: nextStatus } : item)),
    );
    try {
      await api.updateBugStatus(bug.id, { status: nextStatus });
      toast.success(`${bug.bugKey} moved to ${STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      setBugs(previous);
      toast.error(err.message);
    }
  };

  const onDrop = (event, status) => {
    event.preventDefault();
    setDragOverStatus('');
    const bugId = event.dataTransfer.getData('text/plain');
    const bug = bugs.find((item) => item.id === bugId);
    if (bug) moveBug(bug, status);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Bug Board</h1>
          <p className="muted">
            Showing {bugs.length} of {total} bugs. Drag a card to change its status.
          </p>
        </div>
      </div>

      <div className="filter-bar card">
        <label>
          Search
          <input
            value={filters.search}
            onChange={(event) => setFilter('search', event.target.value)}
            placeholder="Title, key, label…"
          />
        </label>
        <label>
          Project
          <select value={filters.project} onChange={(event) => setFilter('project', event.target.value)}>
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </label>
        <label>
          Severity
          <select value={filters.severity} onChange={(event) => setFilter('severity', event.target.value)}>
            <option value="">All severities</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>{SEVERITY_LABELS[severity]}</option>
            ))}
          </select>
        </label>
        <label>
          Assignee
          <select value={filters.assignee} onChange={(event) => setFilter('assignee', event.target.value)}>
            <option value="">Everyone</option>
            {users.map((person) => (
              <option key={person.id} value={person.id}>{person.name}</option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select value={filters.sort} onChange={(event) => setFilter('sort', event.target.value)}>
            <option value="priority">Priority</option>
            <option value="newest">Newest</option>
            <option value="due">Due date</option>
          </select>
        </label>
        {(filters.search || filters.project || filters.severity || filters.assignee) && (
          <button type="button" className="btn btn-ghost" onClick={() => setSearchParams({})}>
            Clear filters
          </button>
        )}
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && bugs.length === 0 && !error && <Skeleton rows={5} />}

      {!error && (
        <div className="kanban">
          {STATUSES.map((status) => {
            const columnBugs = bugs.filter((bug) => bug.status === status);
            return (
              <section
                key={status}
                className={`kanban-column column-${status} ${dragOverStatus === status ? 'drag-over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOverStatus(status);
                }}
                onDragLeave={() => setDragOverStatus('')}
                onDrop={(event) => onDrop(event, status)}
                aria-label={`${STATUS_LABELS[status]} column`}
              >
                <header className="kanban-head">
                  <span className={`column-dot dot-${status}`} aria-hidden="true" />
                  <h2>{STATUS_LABELS[status]}</h2>
                  <span className="count-badge">{columnBugs.length}</span>
                </header>

                <div className="kanban-cards">
                  {columnBugs.length === 0 && !loading && (
                    <p className="column-empty">No bugs here.</p>
                  )}
                  {columnBugs.map((bug) => (
                    <article
                      key={bug.id}
                      className="bug-card"
                      draggable
                      onDragStart={(event) => event.dataTransfer.setData('text/plain', bug.id)}
                      onClick={() => setSelectedBugId(bug.id)}
                    >
                      <div className="bug-card-top">
                        <span className="mono bug-key">{bug.bugKey}</span>
                        <SeverityPill severity={bug.severity} />
                      </div>
                      <h3>{bug.title}</h3>
                      {bug.labels?.length > 0 && (
                        <div className="pill-row">
                          {bug.labels.map((label) => (
                            <span key={label} className="pill pill-neutral">{label}</span>
                          ))}
                        </div>
                      )}
                      <div className="bug-card-meta">
                        <span>Priority: {capitalise(bug.priority || 'medium')}</span>
                        {bug.dueDate && <span>Due {formatDate(bug.dueDate)}</span>}
                        {bug.isOverdue && <span className="pill pill-overdue">Overdue</span>}
                        <span className="bug-card-assignee">
                          {bug.assignee ? (
                            <Avatar name={bug.assignee.name} size="sm" />
                          ) : (
                            <span className="muted">Unassigned</span>
                          )}
                        </span>
                      </div>
                      {/* Status dropdown: the non-drag path (mobile, keyboard). */}
                      <label className="card-status" onClick={(event) => event.stopPropagation()}>
                        Move to
                        <select
                          value={bug.status}
                          onChange={(event) => moveBug(bug, event.target.value)}
                          aria-label={`Move ${bug.bugKey} to another status`}
                        >
                          {STATUSES.map((option) => (
                            <option
                              key={option}
                              value={option}
                              disabled={option !== bug.status && !canTransition(bug.status, option)}
                            >
                              {STATUS_LABELS[option]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {total > bugs.length && (
        <div className="load-more">
          <button type="button" className="btn btn-ghost" onClick={() => setLimit((value) => value + 100)}>
            Load more ({bugs.length} of {total} shown)
          </button>
        </div>
      )}

      {!loading && !error && bugs.length === 0 && (
        <EmptyState
          title="No bugs match these filters"
          message="Try clearing filters, or report a new bug with the New Bug button."
        />
      )}

      {selectedBugId && (
        <BugDrawer bugId={selectedBugId} onClose={() => setSelectedBugId(null)} onChanged={load} />
      )}
      {resolvingBug && (
        <FixProofModal bug={resolvingBug} onClose={() => setResolvingBug(null)} onResolved={load} />
      )}
    </>
  );
}
