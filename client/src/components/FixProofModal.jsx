import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { Modal } from './ui.jsx';

// Resolving a bug needs "fix proof": what was fixed + the commit link.
// Used by the board (drag to Resolved), the card dropdown and the drawer.
export default function FixProofModal({ bug, onClose, onResolved }) {
  const toast = useToast();
  const [fixSummary, setFixSummary] = useState(bug.fixSummary || '');
  const [fixCommitUrl, setFixCommitUrl] = useState(bug.fixCommitUrl || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!fixSummary.trim()) return setError('Please write a short fix summary.');
    if (!fixCommitUrl.trim()) return setError('Please add the fix commit link.');
    setBusy(true);
    setError('');
    try {
      const { bug: updated } = await api.updateBugStatus(bug.id, {
        status: 'resolved',
        fixSummary: fixSummary.trim(),
        fixCommitUrl: fixCommitUrl.trim(),
      });
      toast.success(`${bug.bugKey} resolved with fix proof.`);
      window.dispatchEvent(new Event('bugboard:bugs-changed'));
      onResolved?.(updated);
      onClose();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Resolve ${bug.bugKey}`} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <p className="muted">
          “{bug.title}” — add fix proof so a tester can verify the fix.
        </p>
        {error && <p className="form-error">{error}</p>}
        <label>
          Fix summary *
          <textarea
            rows={3}
            value={fixSummary}
            onChange={(event) => setFixSummary(event.target.value)}
            placeholder="What was wrong and what did you change?"
          />
        </label>
        <label>
          Fix commit URL *
          <input
            type="url"
            value={fixCommitUrl}
            onChange={(event) => setFixCommitUrl(event.target.value)}
            placeholder="https://github.com/owner/repo/commit/abc123"
          />
        </label>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Resolving…' : 'Resolve bug'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
