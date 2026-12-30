import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { formatDateTime, timeAgo } from '../utils/format.js';
import { Avatar, EmptyState, ErrorState, Skeleton } from '../components/ui.jsx';

// Full activity timeline across the workspace.
export default function Activity() {
  const [activity, setActivity] = useState([]);
  const [limit, setLimit] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .getActivity(limit)
      .then((data) => setActivity(data.activity || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [limit]);

  useEffect(load, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Activity</h1>
          <p className="muted">Every bug update, comment and status change.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && activity.length === 0 && <Skeleton rows={5} />}
      {!loading && !error && activity.length === 0 && (
        <EmptyState title="No activity yet" message="Actions on bugs will be recorded here." />
      )}

      {activity.length > 0 && (
        <section className="card">
          <ul className="timeline">
            {activity.map((item) => (
              <li key={item.id}>
                <Avatar name={item.actor?.name || ''} size="sm" />
                <div>
                  <p>{item.message}</p>
                  <span className="muted">
                    {item.actor?.name} · {timeAgo(item.createdAt)} · {formatDateTime(item.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {activity.length >= limit && (
            <div className="load-more">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setLimit((value) => value + 30)}
                disabled={loading}
              >
                {loading ? 'Loading…' : 'Load more activity'}
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
