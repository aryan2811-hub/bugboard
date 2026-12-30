import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { SeverityBars, StatusDonut } from '../components/Charts.jsx';
import BugDrawer from '../components/BugDrawer.jsx';
import { Avatar, EmptyState, ErrorState, SeverityPill, Skeleton, StatusPill } from '../components/ui.jsx';
import { formatDate, timeAgo } from '../utils/format.js';

// Dashboard: KPI cards, severity/status charts, recent activity, my bugs.
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selectedBugId, setSelectedBugId] = useState(null);

  const load = useCallback(() => {
    setError('');
    api.getDashboard().then(setData).catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  // Refresh when a bug changes anywhere (create/edit/status via modal/drawer).
  useEffect(() => {
    window.addEventListener('bugboard:bugs-changed', load);
    return () => window.removeEventListener('bugboard:bugs-changed', load);
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) {
    return (
      <>
        <PageHead />
        <Skeleton rows={5} />
      </>
    );
  }

  const kpis = [
    { label: 'Open critical', value: data.kpis?.openCritical ?? 0, tone: 'critical' },
    { label: 'In progress', value: data.kpis?.inProgress ?? 0, tone: 'progress' },
    { label: 'Resolved this week', value: data.kpis?.resolvedThisWeek ?? 0, tone: 'resolved' },
    { label: 'Overdue', value: data.kpis?.overdue ?? 0, tone: 'overdue' },
  ];

  return (
    <>
      <PageHead />
      <section className="kpi-grid">
        {kpis.map((kpi) => (
          <article key={kpi.label} className={`card kpi-card kpi-${kpi.tone}`}>
            <span className="kpi-value">{kpi.value}</span>
            <span className="kpi-label">{kpi.label}</span>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="card">
          <h2>Severity breakdown</h2>
          <SeverityBars breakdown={data.severityBreakdown} />
          <p className="muted avg-resolution">
            Average resolution time:{' '}
            <strong>
              {data.avgResolutionHours == null
                ? 'no resolved bugs yet'
                : `${Math.round(data.avgResolutionHours * 10) / 10} hours`}
            </strong>
          </p>
        </article>

        <article className="card">
          <h2>Status breakdown</h2>
          <StatusDonut breakdown={data.statusBreakdown} />
        </article>

        <article className="card">
          <div className="card-head">
            <h2>My assigned bugs</h2>
            <Link to="/my-bugs">View all</Link>
          </div>
          {(!data.myBugs || data.myBugs.length === 0) ? (
            <EmptyState title="Nothing assigned to you" message="Bugs assigned to you will appear here." />
          ) : (
            <ul className="bug-list">
              {data.myBugs.map((bug) => (
                <li key={bug.id}>
                  <button type="button" className="bug-list-item" onClick={() => setSelectedBugId(bug.id)}>
                    <span className="mono bug-key">{bug.bugKey}</span>
                    <span className="bug-list-title">{bug.title}</span>
                    <SeverityPill severity={bug.severity} />
                    <StatusPill status={bug.status} />
                    {bug.dueDate && <span className="muted">Due {formatDate(bug.dueDate)}</span>}
                    {bug.isOverdue && <span className="pill pill-overdue">Overdue</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="card">
          <div className="card-head">
            <h2>Recent activity</h2>
            <Link to="/activity">View all</Link>
          </div>
          {(!data.recentActivity || data.recentActivity.length === 0) ? (
            <EmptyState title="No activity yet" message="Bug updates and comments will show up here." />
          ) : (
            <ul className="timeline">
              {data.recentActivity.map((item) => (
                <li key={item.id}>
                  <Avatar name={item.actor?.name || item.actor} size="sm" />
                  <div>
                    <p>{item.message}</p>
                    <span className="muted">
                      {item.actor?.name || ''} · {timeAgo(item.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {selectedBugId && (
        <BugDrawer bugId={selectedBugId} onClose={() => setSelectedBugId(null)} onChanged={load} />
      )}
    </>
  );
}

function PageHead() {
  return (
    <div className="page-head">
      <div>
        <h1>Dashboard</h1>
        <p className="muted">The health of your bug queue at a glance.</p>
      </div>
      <Link to="/board" className="btn btn-ghost">Open Bug Board</Link>
    </div>
  );
}
