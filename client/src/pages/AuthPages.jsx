import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from '../components/ui.jsx';

// Shared split-screen shell for /login and /register: brand panel on the
// left, form on the right (stacked on mobile).
function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <Logo />
        <h1>Track · Fix · Verify</h1>
        <p className="auth-tagline">
          A focused bug tracker for small teams — every bug carries its code
          context and fix proof, so verification is never guesswork.
        </p>
        <div className="workflow-visual" aria-hidden="true">
          <span className="wf-step wf-open">Open</span>
          <span className="wf-arrow">→</span>
          <span className="wf-step wf-progress">In Progress</span>
          <span className="wf-arrow">→</span>
          <span className="wf-step wf-resolved">Resolved</span>
          <span className="wf-arrow">→</span>
          <span className="wf-step wf-verified">Verified</span>
        </div>
        <ul className="auth-features">
          <li>Kanban board with drag-and-drop workflow</li>
          <li>Code context: repo, file, branch and error log</li>
          <li>Fix proof required before a bug can be resolved</li>
          <li>Duplicate warnings when a similar bug already exists</li>
        </ul>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}

// Three one-click demo accounts, clearly labelled as demo/sample data.
function DemoButtons() {
  const { demoLogin } = useAuth();
  const navigate = useNavigate();
  const [busyRole, setBusyRole] = useState('');
  const [error, setError] = useState('');

  const start = async (role) => {
    setBusyRole(role);
    setError('');
    try {
      await demoLogin(role);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyRole('');
    }
  };

  return (
    <div className="demo-box">
      <p className="demo-label">Try the demo (sample data, no sign-up)</p>
      {error && <p className="form-error">{error}</p>}
      <div className="demo-buttons">
        {['admin', 'developer', 'tester'].map((role) => (
          <button
            key={role}
            type="button"
            className="btn btn-ghost"
            disabled={Boolean(busyRole)}
            onClick={() => start(role)}
          >
            {busyRole === role ? 'Opening…' : `Demo ${role[0].toUpperCase()}${role.slice(1)}`}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) return setError('Email and password are required.');
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to your BugBoard workspace.">
      <form onSubmit={submit} className="form">
        {error && <p className="form-error">{error}</p>}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" />
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <DemoButtons />
      <p className="auth-switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'developer' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return setError('Name is required.');
    if (!form.email.trim()) return setError('Email is required.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    setError('');
    try {
      await register(form.name.trim(), form.email.trim(), form.password, form.role);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Start tracking bugs with your team in minutes.">
      <form onSubmit={submit} className="form">
        {error && <p className="form-error">{error}</p>}
        <label>
          Full name
          <input value={form.name} onChange={set('name')} placeholder="Your name" autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="new-password" />
        </label>
        <label>
          Role
          <select value={form.role} onChange={set('role')}>
            <option value="developer">Developer</option>
            <option value="tester">Tester</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <DemoButtons />
      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
