import { Link } from 'react-router-dom';
import { Logo } from '../components/ui.jsx';

// Shown for any unknown URL.
export default function NotFound() {
  return (
    <div className="not-found">
      <Logo />
      <h1>404</h1>
      <p className="muted">This page does not exist — it may have been moved or deleted.</p>
      <Link to="/" className="btn btn-primary">Back to Dashboard</Link>
    </div>
  );
}
