import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, Logo, RoleChip } from './ui.jsx';
import BugFormModal from './BugFormModal.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: '▦', end: true },
  { to: '/projects', label: 'Projects', icon: '▤' },
  { to: '/board', label: 'Bug Board', icon: '▥' },
  { to: '/my-bugs', label: 'My Bugs', icon: '◎' },
  { to: '/team', label: 'Team', icon: '◉' },
  { to: '/activity', label: 'Activity', icon: '↻' },
];

// App shell: sidebar + topbar on desktop, bottom navigation on mobile.
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const searchRef = useRef(null);

  // Ctrl+K (or Cmd+K) jumps to the search box from anywhere.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/board?search=${encodeURIComponent(search.trim())}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav className="side-nav" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
            >
              <span aria-hidden="true">{item.icon}</span> {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="sidebar-foot">Track · Fix · Verify</p>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <span className="topbar-logo"><Logo compact /></span>
          <form className="topbar-search" onSubmit={submitSearch} role="search">
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search bugs…  (Ctrl+K)"
              aria-label="Search bugs"
            />
          </form>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            + New Bug
          </button>
          <div className="user-chip">
            <Avatar name={user?.name} size="sm" />
            <span className="user-chip-text">
              <strong>{user?.name}</strong>
              <RoleChip role={user?.role || 'developer'} />
            </span>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            Logout
          </button>
        </header>

        {user?.isDemo && (
          <div className="demo-banner">Demo workspace — sample data. Changes may reset.</div>
        )}

        <main className="page">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Main mobile">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}
          >
            <span aria-hidden="true">{item.icon}</span>
            <small>{item.label.replace('Bug ', '')}</small>
          </NavLink>
        ))}
      </nav>

      {creating && (
        <BugFormModal
          onClose={() => setCreating(false)}
          onSaved={() => navigate('/board')}
        />
      )}
    </div>
  );
}
