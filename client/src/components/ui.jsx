import { SEVERITY_LABELS, STATUS_LABELS } from '../utils/workflow.js';
import { capitalise, initials } from '../utils/format.js';

// Small shared building blocks used on every page.

export function SeverityPill({ severity }) {
  return (
    <span className={`pill severity-${severity}`}>
      <span className="pill-dot" aria-hidden="true" />
      {SEVERITY_LABELS[severity] || capitalise(severity)}
    </span>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill status-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

export function RoleChip({ role }) {
  return <span className={`pill role-${role}`}>{capitalise(role)}</span>;
}

// Initials avatar. Colour is picked from the name so the same person
// always gets the same colour.
const AVATAR_COLOURS = ['#f5b544', '#8b7cf6', '#4cc2ff', '#3ddc97', '#ff7a90', '#ffb86b'];

export function Avatar({ name = '', size = 'md' }) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  const colour = AVATAR_COLOURS[sum % AVATAR_COLOURS.length];
  return (
    <span
      className={`avatar avatar-${size}`}
      style={{ background: `${colour}26`, color: colour, borderColor: `${colour}55` }}
      title={name}
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}

export function Skeleton({ rows = 3 }) {
  return (
    <div className="skeleton-wrap" aria-label="Loading">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton-row" />
      ))}
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">◎</div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty-state error-state">
      <div className="empty-mark" aria-hidden="true">!</div>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

// Generic modal: overlay click or the × button closes it.
export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{message}</p>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Logo({ compact = false }) {
  return (
    <span className="logo">
      <span className="logo-mark" aria-hidden="true">
        <span /><span /><span />
      </span>
      {!compact && <span className="logo-text">BugBoard</span>}
    </span>
  );
}
