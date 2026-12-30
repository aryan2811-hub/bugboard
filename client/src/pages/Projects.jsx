import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  Avatar, ConfirmDialog, EmptyState, ErrorState, Modal, RoleChip, Skeleton,
} from '../components/ui.jsx';

// Projects: cards with members + bug counts, create/edit/delete, and a
// manage-members modal (add by email, remove).
export default function Projects() {
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formProject, setFormProject] = useState(undefined); // undefined=closed, null=create
  const [deleting, setDeleting] = useState(null);
  const [managing, setManaging] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .getProjects()
      .then((data) => setProjects(data.projects || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.deleteProject(deleting.id);
      toast.success(`Project “${deleting.name}” deleted.`);
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">Group bugs by product or repository.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setFormProject(null)}>
          + New Project
        </button>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <Skeleton rows={4} />}
      {!loading && !error && projects.length === 0 && (
        <EmptyState
          title="No projects yet"
          message="Create your first project, then report bugs against it."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setFormProject(null)}>
              Create project
            </button>
          }
        />
      )}

      <section className="project-grid">
        {projects.map((project) => (
          <article key={project.id} className="card project-card">
            <h2>{project.name}</h2>
            <p className="muted">{project.description || 'No description.'}</p>
            {project.repositoryUrl && (
              <p>
                <a href={project.repositoryUrl} target="_blank" rel="noreferrer">
                  Repository ↗
                </a>
              </p>
            )}
            <div className="project-stats">
              <span><strong>{project.bugCounts?.total ?? 0}</strong> total bugs</span>
              <span><strong>{project.bugCounts?.open ?? 0}</strong> open</span>
            </div>
            <div className="member-avatars" title={(project.members || []).map((m) => m.name).join(', ')}>
              {(project.members || []).slice(0, 6).map((member) => (
                <Avatar key={member.id} name={member.name} size="sm" />
              ))}
              {(project.members || []).length > 6 && (
                <span className="muted">+{project.members.length - 6}</span>
              )}
              {(project.members || []).length === 0 && <span className="muted">No members yet</span>}
            </div>
            <div className="card-actions">
              <Link to={`/board?project=${project.id}`} className="btn btn-ghost btn-small">
                View bugs
              </Link>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setManaging(project)}>
                Members
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setFormProject(project)}>
                Edit
              </button>
              <button type="button" className="btn btn-ghost btn-small btn-danger-text" onClick={() => setDeleting(project)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </section>

      {formProject !== undefined && (
        <ProjectFormModal
          project={formProject}
          onClose={() => setFormProject(undefined)}
          onSaved={load}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete project?"
          message={`“${deleting.name}” will be deleted. This cannot be undone.`}
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
      {managing && (
        <MembersModal
          project={projects.find((item) => item.id === managing.id) || managing}
          onClose={() => setManaging(null)}
          onChanged={load}
        />
      )}
    </>
  );
}

function ProjectFormModal({ project, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(project);
  const [form, setForm] = useState({
    name: project?.name || '',
    description: project?.description || '',
    repositoryUrl: project?.repositoryUrl || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return setError('Project name is required.');
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        repositoryUrl: form.repositoryUrl.trim(),
      };
      if (isEdit) await api.updateProject(project.id, payload);
      else await api.createProject(payload);
      toast.success(isEdit ? 'Project updated.' : 'Project created.');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={submit} className="form">
        {error && <p className="form-error">{error}</p>}
        <label>
          Name *
          <input value={form.name} onChange={set('name')} placeholder="e.g. BugBoard Web" />
        </label>
        <label>
          Description
          <textarea rows={3} value={form.description} onChange={set('description')} placeholder="What is this project?" />
        </label>
        <label>
          Repository URL
          <input type="url" value={form.repositoryUrl} onChange={set('repositoryUrl')} placeholder="https://github.com/owner/repo" />
        </label>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function MembersModal({ project, onClose, onChanged }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async (event) => {
    event.preventDefault();
    if (!email.trim()) return setError('Enter the member’s email.');
    setBusy(true);
    setError('');
    try {
      await api.addMember(project.id, email.trim());
      toast.success('Member added.');
      setEmail('');
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (member) => {
    setBusy(true);
    try {
      await api.removeMember(project.id, member.id);
      toast.success(`${member.name} removed from the project.`);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Members — ${project.name}`} onClose={onClose}>
      <div className="form">
        {error && <p className="form-error">{error}</p>}
        <ul className="member-list">
          {(project.members || []).map((member) => (
            <li key={member.id}>
              <Avatar name={member.name} size="sm" />
              <span className="member-info">
                <strong>{member.name}</strong>
                <small className="muted">{member.email}</small>
              </span>
              <RoleChip role={member.role} />
              <button
                type="button"
                className="btn btn-ghost btn-small btn-danger-text"
                disabled={busy}
                onClick={() => remove(member)}
              >
                Remove
              </button>
            </li>
          ))}
          {(project.members || []).length === 0 && <li className="muted">No members yet.</li>}
        </ul>
        <form onSubmit={add} className="inline-form">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="teammate@example.com"
            aria-label="Member email"
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add member'}
          </button>
        </form>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  );
}
