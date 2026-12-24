import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/projects');
      setProjects(data.projects);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openCreateForm() {
    setEditingProject(null);
    setName('');
    setDescription('');
    setFormError('');
    setShowForm(true);
  }

  function openEditForm(project) {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description || '');
    setFormError('');
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingProject(null);
    setFormError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      if (editingProject) {
        const data = await apiRequest(`/projects/${editingProject._id}`, {
          method: 'PUT',
          body: { name: name.trim(), description: description.trim() },
        });
        setProjects((prev) =>
          prev.map((p) =>
            p._id === editingProject._id
              ? { ...data.project, endpointCount: p.endpointCount }
              : p
          )
        );
      } else {
        const data = await apiRequest('/projects', {
          method: 'POST',
          body: { name: name.trim(), description: description.trim() },
        });
        setProjects((prev) => [data.project, ...prev]);
      }
      closeForm();
    } catch (err) {
      setFormError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');

    try {
      await apiRequest(`/projects/${deleteTarget._id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const totalEndpoints = projects.reduce((sum, p) => sum + (p.endpointCount || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="page-subtitle">Organize API endpoints and catch breaking changes early.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateForm}>
          + New Project
        </button>
      </div>

      {!loading && (
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-icon stat-icon-primary" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <div>
              <div className="stat-label">Projects</div>
              <div className="stat-value">{projects.length}</div>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon stat-icon-safe" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
              </svg>
            </span>
            <div>
              <div className="stat-label">Monitored Endpoints</div>
              <div className="stat-value">{totalEndpoints}</div>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon stat-icon-warn" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </span>
            <div>
              <div className="stat-label">Workspace</div>
              <div className="stat-value" style={{ fontSize: '1.1rem' }}>Private JWT</div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {showForm && (
        <section className="card">
          <div className="section-header">
            <h2>{editingProject ? 'Edit Project' : 'Create Project'}</h2>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="project-name">Project name</label>
              <input
                id="project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Storefront API"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="project-desc">Description</label>
              <input
                id="project-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional short description"
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
              </button>
              <button type="button" className="btn" onClick={closeForm} disabled={saving}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="state-box">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="state-box">
          No projects yet. Create your first project to start monitoring endpoints.
        </div>
      ) : (
        <div className="card-list">
          {projects.map((project) => (
            <article key={project._id} className="item-card">
              <div className="item-card-head">
                <span className="project-avatar" aria-hidden="true">
                  {project.name
                    .trim()
                    .split(/[^a-zA-Z0-9]+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase() || 'PR'}
                </span>
                <div>
                  <h2 className="item-card-title">
                    <Link to={`/projects/${project._id}`}>{project.name}</Link>
                  </h2>
                  <div className="item-card-meta">
                    <span>
                      {project.endpointCount || 0}{' '}
                      {project.endpointCount === 1 ? 'endpoint' : 'endpoints'}
                    </span>
                  </div>
                </div>
              </div>
              {project.description && <p className="item-card-desc">{project.description}</p>}
              <div className="item-card-actions">
                <Link to={`/projects/${project._id}`} className="btn btn-sm btn-primary">
                  Open Project
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openEditForm(project)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => setDeleteTarget(project)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project?"
        message={
          deleteTarget
            ? `Deleting "${deleteTarget.name}" will permanently remove all of its endpoints, consumers, and check history.`
            : ''
        }
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
