import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, EmptyState, ErrorState, RoleChip, Skeleton } from '../components/ui.jsx';

// Everyone in the workspace, with their role.
export default function Team() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .getUsers()
      .then((data) => setUsers(data.users || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team</h1>
          <p className="muted">{users.length} people in this workspace.</p>
        </div>
      </div>

      {user?.isDemo && (
        <div className="demo-banner">Demo workspace — these are sample/demo accounts.</div>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <Skeleton rows={4} />}
      {!loading && !error && users.length === 0 && (
        <EmptyState title="No team members yet" message="Registered users will appear here." />
      )}

      <section className="team-grid">
        {users.map((person) => (
          <article key={person.id} className="card team-card">
            <Avatar name={person.name} size="lg" />
            <div>
              <h2>
                {person.name}
                {person.id === user?.id && <span className="muted"> (you)</span>}
              </h2>
              <p className="muted">{person.email}</p>
              <div className="pill-row">
                <RoleChip role={person.role} />
                {person.isDemo && <span className="pill pill-neutral">Demo account</span>}
              </div>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
