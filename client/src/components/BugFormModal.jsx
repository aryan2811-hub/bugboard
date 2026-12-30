import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { PRIORITIES, SEVERITIES, SEVERITY_LABELS } from '../utils/workflow.js';
import { capitalise } from '../utils/format.js';
import { Modal, SeverityPill, StatusPill } from './ui.jsx';

// Create + edit bug form. On create, the backend may answer 409 with
// DUPLICATE_WARNING; we then show the similar bugs and let the user
// choose "Create anyway" (resubmit with confirmDuplicate: true) or Cancel.
export default function BugFormModal({ bug = null, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(bug);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [duplicates, setDuplicates] = useState(null);

  const [form, setForm] = useState({
    projectId: bug?.project?.id || '',
    title: bug?.title || '',
    description: bug?.description || '',
    stepsToReproduce: bug?.stepsToReproduce || '',
    expectedResult: bug?.expectedResult || '',
    actualResult: bug?.actualResult || '',
    severity: bug?.severity || 'medium',
    priority: bug?.priority || 'medium',
    assigneeId: bug?.assignee?.id || '',
    labels: (bug?.labels || []).join(', '),
    dueDate: bug?.dueDate ? bug.dueDate.slice(0, 10) : '',
    repositoryUrl: bug?.codeContext?.repositoryUrl || '',
    affectedFile: bug?.codeContext?.affectedFile || '',
    branch: bug?.codeContext?.branch || '',
    errorLog: bug?.codeContext?.errorLog || '',
  });

  // Project + assignee dropdowns come from the API.
  useEffect(() => {
    api.getProjects().then(({ projects: list }) => {
      setProjects(list);
      setForm((current) => ({ ...current, projectId: current.projectId || list[0]?.id || '' }));
    }).catch((err) => setError(err.message));
    api.getUsers().then(({ users: list }) => setUsers(list)).catch(() => {});
  }, []);

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const buildPayload = (confirmDuplicate = false) => ({
    projectId: form.projectId,
    title: form.title.trim(),
    description: form.description.trim(),
    stepsToReproduce: form.stepsToReproduce.trim(),
    expectedResult: form.expectedResult.trim(),
    actualResult: form.actualResult.trim(),
    severity: form.severity,
    priority: form.priority,
    assigneeId: form.assigneeId || null,
    labels: form.labels.split(',').map((label) => label.trim()).filter(Boolean),
    dueDate: form.dueDate || null,
    codeContext: {
      repositoryUrl: form.repositoryUrl.trim(),
      affectedFile: form.affectedFile.trim(),
      branch: form.branch.trim(),
      errorLog: form.errorLog.trim(),
    },
    ...(confirmDuplicate ? { confirmDuplicate: true } : {}),
  });

  const submit = async (event, confirmDuplicate = false) => {
    event?.preventDefault();
    if (!form.projectId) return setError('Please choose a project. Create one first if the list is empty.');
    if (!form.title.trim()) return setError('Title is required.');
    setBusy(true);
    setError('');
    try {
      const payload = buildPayload(confirmDuplicate);
      const { bug: saved } = isEdit
        ? await api.updateBug(bug.id, payload)
        : await api.createBug(payload);
      toast.success(isEdit ? `${saved.bugKey} updated.` : `${saved.bugKey} created.`);
      window.dispatchEvent(new Event('bugboard:bugs-changed'));
      onSaved?.(saved);
      onClose();
    } catch (err) {
      if (err.status === 409 && err.data?.code === 'DUPLICATE_WARNING') {
        // Show the warning list instead of a plain error.
        setDuplicates(err.data.duplicates || []);
        setError(err.message);
      } else {
        setError(err.message);
        toast.error(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={isEdit ? `Edit ${bug.bugKey}` : 'Report a new bug'} onClose={onClose} wide>
      <form onSubmit={submit} className="form">
        {error && <p className="form-error">{error}</p>}

        {duplicates && (
          <div className="duplicate-box">
            <strong>Possible duplicates found</strong>
            <p className="muted">These bugs look similar. Open the board to check them, or create anyway.</p>
            <ul>
              {duplicates.map((item) => (
                <li key={item.id}>
                  <span className="mono">{item.bugKey}</span> {item.title} <StatusPill status={item.status} />
                </li>
              ))}
            </ul>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={(event) => submit(event, true)}
              >
                {busy ? 'Creating…' : 'Create anyway'}
              </button>
            </div>
          </div>
        )}

        <div className="form-grid">
          <label>
            Project *
            <select value={form.projectId} onChange={set('projectId')}>
              <option value="">Select project…</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </label>
          <label>
            Assignee
            <select value={form.assigneeId} onChange={set('assigneeId')}>
              <option value="">Unassigned</option>
              {users.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} ({person.role})
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Title *
          <input value={form.title} onChange={set('title')} placeholder="Short, clear summary of the bug" />
        </label>
        <label>
          Description
          <textarea rows={3} value={form.description} onChange={set('description')} placeholder="What is happening?" />
        </label>
        <label>
          Steps to reproduce
          <textarea rows={3} value={form.stepsToReproduce} onChange={set('stepsToReproduce')} placeholder={'1. Open…\n2. Click…\n3. See error'} />
        </label>
        <div className="form-grid">
          <label>
            Expected result
            <textarea rows={2} value={form.expectedResult} onChange={set('expectedResult')} />
          </label>
          <label>
            Actual result
            <textarea rows={2} value={form.actualResult} onChange={set('actualResult')} />
          </label>
        </div>

        <div className="form-grid form-grid-3">
          <label>
            Severity <SeverityPill severity={form.severity} />
            <select value={form.severity} onChange={set('severity')}>
              {SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>{SEVERITY_LABELS[severity]}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>{capitalise(priority)}</option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input type="date" value={form.dueDate} onChange={set('dueDate')} />
          </label>
        </div>

        <label>
          Labels (comma separated)
          <input value={form.labels} onChange={set('labels')} placeholder="ui, login, regression" />
        </label>

        <fieldset className="code-context-fields">
          <legend>Code context (optional)</legend>
          <div className="form-grid">
            <label>
              Repository URL
              <input type="url" value={form.repositoryUrl} onChange={set('repositoryUrl')} placeholder="https://github.com/owner/repo" />
            </label>
            <label>
              Affected file
              <input value={form.affectedFile} onChange={set('affectedFile')} placeholder="src/pages/Login.jsx" className="mono-input" />
            </label>
            <label>
              Branch
              <input value={form.branch} onChange={set('branch')} placeholder="main" className="mono-input" />
            </label>
          </div>
          <label>
            Error log
            <textarea rows={3} value={form.errorLog} onChange={set('errorLog')} placeholder="Paste the error / stack trace" className="mono-input" />
          </label>
        </fieldset>

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create bug'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
