import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import JsonEditor, { parseJsonInput } from '../components/JsonEditor';
import ConfirmDialog from '../components/ConfirmDialog';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingProject, setEditingProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [confirmProjectDelete, setConfirmProjectDelete] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const [showEndpointForm, setShowEndpointForm] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState(null);
  const [method, setMethod] = useState('GET');
  const [path, setPath] = useState('/');
  const [description, setDescription] = useState('');
  const [baselineText, setBaselineText] = useState('');
  const [endpointError, setEndpointError] = useState('');
  const [savingEndpoint, setSavingEndpoint] = useState(false);

  const [deleteEndpointTarget, setDeleteEndpointTarget] = useState(null);
  const [deletingEndpoint, setDeletingEndpoint] = useState(false);

  useEffect(() => {
    loadData();
  }, [projectId]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [projectData, endpointsData] = await Promise.all([
        apiRequest(`/projects/${projectId}`),
        apiRequest(`/projects/${projectId}/endpoints`),
      ]);
      setProject(projectData.project);
      setProjectName(projectData.project.name);
      setProjectDesc(projectData.project.description || '');
      setEndpoints(endpointsData.endpoints);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleProjectSave(e) {
    e.preventDefault();
    setSavingProject(true);
    setError('');
    try {
      const data = await apiRequest(`/projects/${projectId}`, {
        method: 'PUT',
        body: { name: projectName.trim(), description: projectDesc.trim() },
      });
      setProject(data.project);
      setEditingProject(false);
    } catch (err) {
      setError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSavingProject(false);
    }
  }

  async function handleProjectDelete() {
    setDeletingProject(true);
    try {
      await apiRequest(`/projects/${projectId}`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      setError(err.message);
      setConfirmProjectDelete(false);
      setDeletingProject(false);
    }
  }

  function openCreateEndpoint() {
    setEditingEndpoint(null);
    setMethod('GET');
    setPath('/');
    setDescription('');
    setBaselineText('');
    setEndpointError('');
    setShowEndpointForm(true);
  }

  function openEditEndpoint(endpoint) {
    setEditingEndpoint(endpoint);
    setMethod(endpoint.method);
    setPath(endpoint.path);
    setDescription(endpoint.description || '');
    setBaselineText(
      endpoint.hasBaseline ? JSON.stringify(endpoint.baselineResponse, null, 2) : ''
    );
    setEndpointError('');
    setShowEndpointForm(true);
  }

  function closeEndpointForm() {
    setShowEndpointForm(false);
    setEditingEndpoint(null);
    setEndpointError('');
  }

  async function handleEndpointSubmit(e) {
    e.preventDefault();
    setEndpointError('');

    const payload = {
      method,
      path: path.trim(),
      description: description.trim(),
    };

    if (baselineText.trim()) {
      const parsed = parseJsonInput(baselineText);
      if (!parsed.valid) {
        setEndpointError(parsed.error);
        return;
      }
      payload.baselineResponse = parsed.value;
    }

    setSavingEndpoint(true);
    try {
      if (editingEndpoint) {
        const data = await apiRequest(`/endpoints/${editingEndpoint._id}`, {
          method: 'PUT',
          body: payload,
        });
        setEndpoints((prev) =>
          prev.map((ep) =>
            ep._id === editingEndpoint._id
              ? {
                  ...data.endpoint,
                  consumerCount: ep.consumerCount,
                  latestCheck: ep.latestCheck,
                }
              : ep
          )
        );
      } else {
        const data = await apiRequest(`/projects/${projectId}/endpoints`, {
          method: 'POST',
          body: payload,
        });
        setEndpoints((prev) => [
          { ...data.endpoint, consumerCount: 0, latestCheck: null },
          ...prev,
        ]);
      }
      closeEndpointForm();
    } catch (err) {
      setEndpointError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSavingEndpoint(false);
    }
  }

  async function handleDeleteEndpoint() {
    if (!deleteEndpointTarget) return;
    setDeletingEndpoint(true);
    setError('');
    try {
      await apiRequest(`/endpoints/${deleteEndpointTarget._id}`, { method: 'DELETE' });
      setEndpoints((prev) => prev.filter((ep) => ep._id !== deleteEndpointTarget._id));
      setDeleteEndpointTarget(null);
    } catch (err) {
      setError(err.message);
      setDeleteEndpointTarget(null);
    } finally {
      setDeletingEndpoint(false);
    }
  }

  if (loading) {
    return <div className="state-box">Loading project...</div>;
  }

  if (!project) {
    return (
      <div>
        <div className="alert alert-error">{error || 'Project not found.'}</div>
        <Link to="/" className="btn">
          Back to Projects
        </Link>
      </div>
    );
  }

  const withBaselineCount = endpoints.filter((ep) => ep.hasBaseline).length;
  const breakingCount = endpoints.filter((ep) => ep.latestCheck?.status === 'breaking').length;

  return (
    <div>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Projects</Link>
        <span>/</span>
        <span>{project.name}</span>
      </nav>

      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="page-subtitle">{project.description}</p>}
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => setEditingProject((prev) => !prev)}
          >
            Edit Project
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmProjectDelete(true)}
          >
            Delete Project
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-icon stat-icon-primary" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="16 18 22 12 16 6" />
              <polyline points="8 6 2 12 8 18" />
            </svg>
          </span>
          <div>
            <div className="stat-label">Endpoints</div>
            <div className="stat-value">{endpoints.length}</div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon stat-icon-safe" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </span>
          <div>
            <div className="stat-label">With Baseline</div>
            <div className="stat-value">{withBaselineCount}</div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon stat-icon-danger" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </span>
          <div>
            <div className="stat-label">Latest Breaking</div>
            <div className="stat-value">{breakingCount}</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {editingProject && (
        <section className="card">
          <div className="section-header">
            <h2>Edit Project Details</h2>
          </div>
          <form className="form-stack" onSubmit={handleProjectSave}>
            <div className="field">
              <label htmlFor="edit-project-name">Project name</label>
              <input
                id="edit-project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="edit-project-desc">Description</label>
              <input
                id="edit-project-desc"
                type="text"
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={savingProject}>
                {savingProject ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setEditingProject(false)}
                disabled={savingProject}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <div className="section-header">
          <h2>Endpoints ({endpoints.length})</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateEndpoint}>
            + Add Endpoint
          </button>
        </div>

        {showEndpointForm && (
          <div className="card-subtle">
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
              {editingEndpoint ? 'Edit Endpoint' : 'New Endpoint'}
            </h3>

            {endpointError && (
              <div className="alert alert-error" role="alert">
                {endpointError}
              </div>
            )}

            <form className="form-stack" onSubmit={handleEndpointSubmit}>
              <div className="form-row">
                <div className="field field-narrow">
                  <label htmlFor="ep-method">Method</label>
                  <select
                    id="ep-method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                  >
                    {HTTP_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="ep-path">Path</label>
                  <input
                    id="ep-path"
                    type="text"
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    placeholder="/api/users"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="ep-desc">Description</label>
                <input
                  id="ep-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional short description"
                />
              </div>

              <JsonEditor
                id="ep-baseline"
                label="Approved baseline JSON (optional)"
                value={baselineText}
                onChange={setBaselineText}
                placeholder={'{\n  "user": {\n    "id": 1,\n    "email": "ada@example.com"\n  }\n}'}
                rows={7}
              />

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={savingEndpoint}>
                  {savingEndpoint
                    ? 'Saving...'
                    : editingEndpoint
                      ? 'Save Endpoint'
                      : 'Create Endpoint'}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={closeEndpointForm}
                  disabled={savingEndpoint}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {endpoints.length === 0 ? (
          <div className="state-box">
            No endpoints yet. Add an endpoint and paste its approved baseline JSON response.
          </div>
        ) : (
          <div>
            {endpoints.map((endpoint) => (
              <div key={endpoint._id} className="endpoint-row">
                <div className="endpoint-main">
                  <Link
                    to={`/projects/${projectId}/endpoints/${endpoint._id}`}
                    className="endpoint-link"
                  >
                    <StatusBadge method={endpoint.method}>{endpoint.method}</StatusBadge>
                    <span className="mono">{endpoint.path}</span>
                  </Link>
                  {endpoint.description && (
                    <span className="item-card-desc">{endpoint.description}</span>
                  )}
                  <div className="item-card-meta">
                    <span>
                      {endpoint.hasBaseline
                        ? `Baseline v${endpoint.baselineVersion || 1}`
                        : 'No baseline saved'}
                    </span>
                    <span>•</span>
                    <span>
                      {endpoint.consumerCount || 0}{' '}
                      {endpoint.consumerCount === 1 ? 'consumer' : 'consumers'}
                    </span>
                    {endpoint.latestCheck && (
                      <>
                        <span>•</span>
                        <StatusBadge variant={endpoint.latestCheck.status}>
                          last: {endpoint.latestCheck.status}
                        </StatusBadge>
                      </>
                    )}
                  </div>
                </div>

                <div className="form-actions">
                  <Link
                    to={`/projects/${projectId}/endpoints/${endpoint._id}`}
                    className="btn btn-sm btn-primary"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openEditEndpoint(endpoint)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setDeleteEndpointTarget(endpoint)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmProjectDelete}
        title="Delete project?"
        message={`Deleting "${project.name}" will permanently remove all of its endpoints, consumers, and check history.`}
        busy={deletingProject}
        onConfirm={handleProjectDelete}
        onCancel={() => setConfirmProjectDelete(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteEndpointTarget)}
        title="Delete endpoint?"
        message={
          deleteEndpointTarget
            ? `Deleting ${deleteEndpointTarget.method} ${deleteEndpointTarget.path} will also remove its consumers and check history.`
            : ''
        }
        busy={deletingEndpoint}
        onConfirm={handleDeleteEndpoint}
        onCancel={() => setDeleteEndpointTarget(null)}
      />
    </div>
  );
}
