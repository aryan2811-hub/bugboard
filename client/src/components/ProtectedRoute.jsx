import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Skeleton } from './ui.jsx';

// Wraps pages that need a logged-in user; sends everyone else to /login.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="auth-loading">
        <Skeleton rows={4} />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
