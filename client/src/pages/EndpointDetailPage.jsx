import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import JsonEditor, { parseJsonInput } from '../components/JsonEditor';
import ChangeList from '../components/ChangeList';
import ConfirmDialog from '../components/ConfirmDialog';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function formatDate(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString();
}

function parseUsedFields(text) {
  return text
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function EndpointDetailPage() {
  const { projectId, endpointId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [endpoint, setEndpoint] = useState(null);
  const [consumers, setConsumers] = useState([]);
  const [checks, setChecks] = useState([]);
  const [selectedCheckId, setSelectedCheckId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingMeta, setEditingMeta] = useState(false);
  const [metaMethod, setMetaMethod] = useState('GET');
  const [metaPath, setMetaPath] = useState('/');
  const [metaDesc, setMetaDesc] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [confirmDeleteEndpoint, setConfirmDeleteEndpoint] = useState(false);
  const [deletingEndpoint, setDeletingEndpoint] = useState(false);

  const [baselineText, setBaselineText] = useState('');
  const [baselineMessage, setBaselineMessage] = useState('');
  const [baselineError, setBaselineError] = useState('');
  const [savingBaseline, setSavingBaseline] = useState(false);

  const [showConsumerForm, setShowConsumerForm] = useState(false);
  const [editingConsumer, setEditingConsumer] = useState(null);
  const [consumerName, setConsumerName] = useState('');
  const [consumerType, setConsumerType] = useState('screen');
  const [consumerFieldsText, setConsumerFieldsText] = useState('');
  const [consumerError, setConsumerError] = useState('');
  const [savingConsumer, setSavingConsumer] = useState(false);
  const [deleteConsumerTarget, setDeleteConsumerTarget] = useState(null);
  const [deletingConsumer, setDeletingConsumer] = useState(false);

  const [newResponseText, setNewResponseText] = useState('');
  const [checkError, setCheckError] = useState('');
  const [runningCheck, setRunningCheck] = useState(false);
  const [approveError, setApproveError] = useState('');
  const [approveSuccess, setApproveSuccess] = useState('');
  const [approvingId, setApprovingId] = useState(null);

  useEffect(() => {
    loadAll();
  }, [projectId, endpointId]);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [projectData, endpointData, consumerData, checkData] = await Promise.all([
        apiRequest(`/projects/${projectId}`),
        apiRequest(`/endpoints/${endpointId}`),
        apiRequest(`/endpoints/${endpointId}/consumers`),
        apiRequest(`/endpoints/${endpointId}/checks`),
      ]);

      setProject(projectData.project);
      setEndpoint(endpointData.endpoint);
      setMetaMethod(endpointData.endpoint.method);
      setMetaPath(endpointData.endpoint.path);
      setMetaDesc(endpointData.endpoint.description || '');
      setBaselineText(
        endpointData.endpoint.hasBaseline
          ? JSON.stringify(endpointData.endpoint.baselineResponse, null, 2)
          : ''
      );
      setConsumers(consumerData.consumers);
      setChecks(checkData.checks);
      setSelectedCheckId(checkData.checks[0]?._id || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveMeta(e) {
    e.preventDefault();
    setSavingMeta(true);
    setError('');
    try {
      const data = await apiRequest(`/endpoints/${endpointId}`, {
        method: 'PUT',
        body: {
          method: metaMethod,
          path: metaPath.trim(),
          description: metaDesc.trim(),
        },
      });
      setEndpoint(data.endpoint);
      setEditingMeta(false);
    } catch (err) {
      setError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleDeleteEndpoint() {
    setDeletingEndpoint(true);
    try {
      await apiRequest(`/endpoints/${endpointId}`, { method: 'DELETE' });
      navigate(`/projects/${projectId}`);
    } catch (err) {
      setError(err.message);
      setConfirmDeleteEndpoint(false);
      setDeletingEndpoint(false);
    }
  }

  async function handleSaveBaseline(e) {
    e.preventDefault();
    setBaselineError('');
    setBaselineMessage('');

    const parsed = parseJsonInput(baselineText);
    if (!parsed.valid) {
      setBaselineError(parsed.error);
      return;
    }

    setSavingBaseline(true);
    try {
      const data = await apiRequest(`/endpoints/${endpointId}`, {
        method: 'PUT',
        body: { baselineResponse: parsed.value },
      });
      setEndpoint(data.endpoint);
      setBaselineText(JSON.stringify(data.endpoint.baselineResponse, null, 2));
      setBaselineMessage(`Baseline saved (v${data.endpoint.baselineVersion}).`);
    } catch (err) {
      setBaselineError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSavingBaseline(false);
    }
  }

  function openAddConsumer() {
    setEditingConsumer(null);
    setConsumerName('');
    setConsumerType('screen');
    setConsumerFieldsText('');
    setConsumerError('');
    setShowConsumerForm(true);
  }

  function openEditConsumer(consumer) {
    setEditingConsumer(consumer);
    setConsumerName(consumer.name);
    setConsumerType(consumer.type);
    setConsumerFieldsText((consumer.usedFields || []).join(', '));
    setConsumerError('');
    setShowConsumerForm(true);
  }

  function closeConsumerForm() {
    setShowConsumerForm(false);
    setEditingConsumer(null);
    setConsumerError('');
  }

  async function handleConsumerSubmit(e) {
    e.preventDefault();
    setConsumerError('');
    const usedFields = parseUsedFields(consumerFieldsText);
    setSavingConsumer(true);

    try {
      if (editingConsumer) {
        const data = await apiRequest(`/consumers/${editingConsumer._id}`, {
          method: 'PUT',
          body: {
            name: consumerName.trim(),
            type: consumerType,
            usedFields,
          },
        });
        setConsumers((prev) =>
          prev.map((c) => (c._id === editingConsumer._id ? data.consumer : c))
        );
      } else {
        const data = await apiRequest(`/endpoints/${endpointId}/consumers`, {
          method: 'POST',
          body: {
            name: consumerName.trim(),
            type: consumerType,
            usedFields,
          },
        });
        setConsumers((prev) => [data.consumer, ...prev]);
      }
      closeConsumerForm();
    } catch (err) {
      setConsumerError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setSavingConsumer(false);
    }
  }

  async function handleDeleteConsumer() {
    if (!deleteConsumerTarget) return;
    setDeletingConsumer(true);
    setError('');
    try {
      await apiRequest(`/consumers/${deleteConsumerTarget._id}`, { method: 'DELETE' });
      setConsumers((prev) => prev.filter((c) => c._id !== deleteConsumerTarget._id));
      setDeleteConsumerTarget(null);
    } catch (err) {
      setError(err.message);
      setDeleteConsumerTarget(null);
    } finally {
      setDeletingConsumer(false);
    }
  }

  async function handleRunCheck(e) {
    e.preventDefault();
    setCheckError('');
    setApproveError('');
    setApproveSuccess('');

    const parsed = parseJsonInput(newResponseText);
    if (!parsed.valid) {
      setCheckError(parsed.error);
      return;
    }

    setRunningCheck(true);
    try {
      const data = await apiRequest(`/endpoints/${endpointId}/checks`, {
        method: 'POST',
        body: { newResponse: parsed.value },
      });
      setChecks((prev) => [data.check, ...prev]);
      setSelectedCheckId(data.check._id);
    } catch (err) {
      setCheckError(err.errors?.length ? err.errors.join(' ') : err.message);
    } finally {
      setRunningCheck(false);
    }
  }

  async function handleApproveCheck(check) {
    setApproveError('');
    setApproveSuccess('');
    setApprovingId(check._id);

    try {
      const data = await apiRequest(`/checks/${check._id}/approve`, {
        method: 'POST',
      });
      setEndpoint(data.endpoint);
      setBaselineText(JSON.stringify(data.endpoint.baselineResponse, null, 2));
      setChecks((prev) => prev.map((c) => (c._id === check._id ? data.check : c)));
      setSelectedCheckId(data.check._id);
      setApproveSuccess(`Approved as new baseline (v${data.endpoint.baselineVersion}).`);
    } catch (err) {
      // Surface 409 conflict messages for stale or already-approved checks
      setApproveError(err.message);
    } finally {
      setApprovingId(null);
    }
  }

  if (loading) {
    return <div className="state-box">Loading endpoint...</div>;
  }

  if (!endpoint) {
    return (
      <div>
        <div className="alert alert-error">{error || 'Endpoint not found.'}</div>
        <Link to={`/projects/${projectId}`} className="btn">
          Back to Project
        </Link>
      </div>
    );
  }

  const selectedCheck = checks.find((c) => c._id === selectedCheckId) || null;
  const isSelectedOutdated =
    selectedCheck &&
    !selectedCheck.isApproved &&
    selectedCheck.baseBaselineVersion !== (endpoint.baselineVersion || 0);

  const uniqueAffectedCount = selectedCheck
    ? new Set(
        selectedCheck.changes
          .flatMap((c) => c.affectedConsumers || [])
          .map((c) => c.consumer || c.name)
      ).size
    : 0;

  return (
    <div>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Projects</Link>
        <span>/</span>
        <Link to={`/projects/${projectId}`}>{project?.name || 'Project'}</Link>
        <span>/</span>
        <span className="mono">{endpoint.path}</span>
      </nav>

      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <StatusBadge method={endpoint.method}>{endpoint.method}</StatusBadge>
            <span className="mono">{endpoint.path}</span>
          </h1>
          <p className="page-subtitle">
            {endpoint.description || 'Compare sample JSON responses against the approved baseline.'}
            {endpoint.hasBaseline && (
              <>
                {' '}
                • <strong>Baseline v{endpoint.baselineVersion || 1}</strong>
                {endpoint.baselineUpdatedAt && ` (updated ${formatDate(endpoint.baselineUpdatedAt)})`}
              </>
            )}
          </p>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setEditingMeta((prev) => !prev)}
          >
            Edit Endpoint
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => setConfirmDeleteEndpoint(true)}
          >
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {editingMeta && (
        <section className="card">
          <div className="section-header">
            <h2>Edit Endpoint</h2>
          </div>
          <form className="form-stack" onSubmit={handleSaveMeta}>
            <div className="form-row">
              <div className="field field-narrow">
                <label htmlFor="meta-method">Method</label>
                <select
                  id="meta-method"
                  value={metaMethod}
                  onChange={(e) => setMetaMethod(e.target.value)}
                >
                  {HTTP_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="meta-path">Path</label>
                <input
                  id="meta-path"
                  type="text"
                  value={metaPath}
                  onChange={(e) => setMetaPath(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="meta-desc">Description</label>
              <input
                id="meta-desc"
                type="text"
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={savingMeta}>
                {savingMeta ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setEditingMeta(false)}
                disabled={savingMeta}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="section-header">
            <h2>Approved Baseline</h2>
            {endpoint.hasBaseline ? (
              <StatusBadge variant="safe">v{endpoint.baselineVersion || 1}</StatusBadge>
            ) : (
              <StatusBadge variant="warn">Missing</StatusBadge>
            )}
          </div>

          {baselineError && (
            <div className="alert alert-error" role="alert">
              {baselineError}
            </div>
          )}
          {baselineMessage && (
            <div className="alert alert-success" role="status">
              {baselineMessage}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSaveBaseline}>
            <JsonEditor
              id="baseline-json"
              label="baseline.json"
              value={baselineText}
              onChange={setBaselineText}
              placeholder={'{\n  "user": {\n    "name": "Ada",\n    "email": "ada@example.com"\n  }\n}'}
              rows={9}
              required
            />
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={savingBaseline}>
                {savingBaseline ? 'Saving...' : 'Save Baseline'}
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="section-header">
            <h2>Consumers ({consumers.length})</h2>
            <button type="button" className="btn btn-sm btn-primary" onClick={openAddConsumer}>
              + Add Consumer
            </button>
          </div>

          {showConsumerForm && (
            <div className="card-subtle">
              {consumerError && (
                <div className="alert alert-error" role="alert">
                  {consumerError}
                </div>
              )}

              <form className="form-stack" onSubmit={handleConsumerSubmit}>
                <div className="form-row">
                  <div className="field">
                    <label htmlFor="consumer-name">Name</label>
                    <input
                      id="consumer-name"
                      type="text"
                      value={consumerName}
                      onChange={(e) => setConsumerName(e.target.value)}
                      placeholder="e.g. Profile Screen"
                      required
                    />
                  </div>
                  <div className="field field-narrow">
                    <label htmlFor="consumer-type">Type</label>
                    <select
                      id="consumer-type"
                      value={consumerType}
                      onChange={(e) => setConsumerType(e.target.value)}
                    >
                      <option value="screen">screen</option>
                      <option value="service">service</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="consumer-fields">Used field paths</label>
                  <input
                    id="consumer-fields"
                    type="text"
                    value={consumerFieldsText}
                    onChange={(e) => setConsumerFieldsText(e.target.value)}
                    placeholder="user.email, items[].id"
                  />
                  <span className="field-hint">
                    Comma-separated dot paths (use <code>[]</code> for arrays).
                  </span>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingConsumer}>
                    {savingConsumer
                      ? 'Saving...'
                      : editingConsumer
                        ? 'Save Consumer'
                        : 'Add Consumer'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={closeConsumerForm}
                    disabled={savingConsumer}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {consumers.length === 0 ? (
            <div className="state-box">
              No consumers registered yet. Add screens or services that depend on this endpoint.
            </div>
          ) : (
            <div>
              {consumers.map((consumer) => (
                <div key={consumer._id} className="consumer-row">
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>{consumer.name}</strong>
                      <StatusBadge variant="neutral">{consumer.type}</StatusBadge>
                    </div>
                    <div className="field-tags">
                      {consumer.usedFields && consumer.usedFields.length > 0 ? (
                        consumer.usedFields.map((field) => (
                          <span key={field} className="field-tag">
                            {field}
                          </span>
                        ))
                      ) : (
                        <span className="field-hint">No specific fields listed</span>
                      )}
                    </div>
                  </div>
                  <div className="form-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openEditConsumer(consumer)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setDeleteConsumerTarget(consumer)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="section-header">
          <h2>Run a Check</h2>
        </div>

        {!endpoint.hasBaseline && (
          <div className="alert alert-warn">
            Save an approved baseline JSON response above before running a check.
          </div>
        )}

        {checkError && (
          <div className="alert alert-error" role="alert">
            {checkError}
          </div>
        )}

        <form className="form-stack" onSubmit={handleRunCheck}>
          <JsonEditor
            id="new-response-json"
            label="candidate-response.json"
            value={newResponseText}
            onChange={setNewResponseText}
            placeholder={'{\n  "user": {\n    "name": "Ada"\n  },\n  "active": true\n}'}
            rows={8}
            required
          />
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={runningCheck || !endpoint.hasBaseline}
            >
              {runningCheck ? 'Running Check...' : 'Run Breaking-Change Check'}
            </button>
          </div>
        </form>
      </section>

      {selectedCheck && (
        <section className="card">
          <div className="section-header">
            <h2>Check Result</h2>
            <span className="field-hint">{formatDate(selectedCheck.createdAt)}</span>
          </div>

          {approveError && (
            <div className="alert alert-error" role="alert">
              {approveError}
            </div>
          )}
          {approveSuccess && (
            <div className="alert alert-success" role="status">
              {approveSuccess}
            </div>
          )}

          {isSelectedOutdated && (
            <div className="alert alert-warn">
              This check was run against baseline v{selectedCheck.baseBaselineVersion}, but the
              current baseline is v{endpoint.baselineVersion}. Approving it will be rejected (409)
              to avoid overwriting the newer baseline.
            </div>
          )}

          <div className="stats-grid" style={{ marginBottom: '1rem' }}>
            <div className="stat-card">
              <span className="stat-icon stat-icon-danger" aria-hidden="true">
                <strong>!</strong>
              </span>
              <div>
                <div className="stat-label">Breaking</div>
                <div className="stat-value">{selectedCheck.breakingCount}</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon stat-icon-safe" aria-hidden="true">
                <strong>+</strong>
              </span>
              <div>
                <div className="stat-label">Safe Added</div>
                <div className="stat-value">{selectedCheck.safeCount}</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon stat-icon-warn" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <div>
                <div className="stat-label">Affected Consumers</div>
                <div className="stat-value">{uniqueAffectedCount}</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon stat-icon-primary" aria-hidden="true">
                <strong>v{selectedCheck.baseBaselineVersion}</strong>
              </span>
              <div>
                <div className="stat-label">Compared To</div>
                <div className="stat-value" style={{ fontSize: '1.1rem' }}>
                  Baseline v{selectedCheck.baseBaselineVersion}
                </div>
              </div>
            </div>
          </div>

          <div className="summary-bar">
            <div className="summary-stats">
              <StatusBadge variant={selectedCheck.status}>{selectedCheck.status}</StatusBadge>
              {selectedCheck.isApproved && <StatusBadge variant="approved">approved</StatusBadge>}
              {isSelectedOutdated && <StatusBadge variant="warn">outdated</StatusBadge>}
            </div>

            {!selectedCheck.isApproved && (
              <button
                type="button"
                className="btn btn-safe btn-sm"
                onClick={() => handleApproveCheck(selectedCheck)}
                disabled={approvingId === selectedCheck._id}
              >
                {approvingId === selectedCheck._id ? 'Approving...' : 'Approve as Baseline'}
              </button>
            )}
          </div>

          <ChangeList changes={selectedCheck.changes} />

          <details style={{ marginTop: '1rem' }}>
            <summary style={{ cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              View checked JSON payload
            </summary>
            <pre className="json-preview" style={{ marginTop: '0.55rem' }}>
              {JSON.stringify(selectedCheck.newResponse, null, 2)}
            </pre>
          </details>
        </section>
      )}

      <section className="card">
        <div className="section-header">
          <h2>Check History ({checks.length})</h2>
        </div>

        {checks.length === 0 ? (
          <div className="state-box">No checks run yet for this endpoint.</div>
        ) : (
          checks.map((check) => {
            const outdated =
              !check.isApproved && check.baseBaselineVersion !== (endpoint.baselineVersion || 0);
            const selected = check._id === selectedCheckId;

            return (
              <div key={check._id} className={`history-item ${selected ? 'is-selected' : ''}`}>
                <div className="history-head">
                  <div className="history-meta">
                    <StatusBadge variant={check.status}>{check.status}</StatusBadge>
                    <span>
                      <strong>{check.breakingCount}</strong> breaking,{' '}
                      <strong>{check.safeCount}</strong> safe
                    </span>
                    <span className="field-hint">vs v{check.baseBaselineVersion}</span>
                    {check.isApproved && <StatusBadge variant="approved">approved</StatusBadge>}
                    {outdated && <StatusBadge variant="warn">outdated</StatusBadge>}
                  </div>
                  <div className="form-actions">
                    <span className="field-hint">{formatDate(check.createdAt)}</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setSelectedCheckId(check._id);
                        setApproveError('');
                        setApproveSuccess('');
                      }}
                    >
                      {selected ? 'Viewing' : 'View'}
                    </button>
                    {!check.isApproved && (
                      <button
                        type="button"
                        className="btn btn-sm btn-safe"
                        onClick={() => {
                          setSelectedCheckId(check._id);
                          handleApproveCheck(check);
                        }}
                        disabled={approvingId === check._id}
                      >
                        {approvingId === check._id ? 'Approving...' : 'Approve'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      <ConfirmDialog
        open={confirmDeleteEndpoint}
        title="Delete endpoint?"
        message={`Deleting ${endpoint.method} ${endpoint.path} will also remove its consumers and check history.`}
        busy={deletingEndpoint}
        onConfirm={handleDeleteEndpoint}
        onCancel={() => setConfirmDeleteEndpoint(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteConsumerTarget)}
        title="Delete consumer?"
        message={
          deleteConsumerTarget
            ? `Remove "${deleteConsumerTarget.name}" from this endpoint? Past check snapshots will be kept.`
            : ''
        }
        busy={deletingConsumer}
        onConfirm={handleDeleteConsumer}
        onCancel={() => setDeleteConsumerTarget(null)}
      />
    </div>
  );
}
