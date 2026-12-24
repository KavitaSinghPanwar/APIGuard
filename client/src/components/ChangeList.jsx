import StatusBadge from './StatusBadge';

export default function ChangeList({ changes }) {
  if (!changes || changes.length === 0) {
    return (
      <div className="alert alert-success" style={{ marginBottom: 0 }}>
        No structural differences found between the baseline and this response.
      </div>
    );
  }

  return (
    <div className="change-list">
      {changes.map((change, index) => (
        <div
          key={`${change.path}-${change.kind}-${index}`}
          className={`change-item ${change.breaking ? 'is-breaking' : 'is-safe'}`}
        >
          <div className="change-head">
            <StatusBadge variant={change.breaking ? 'breaking' : 'safe'}>
              {change.breaking ? 'breaking' : 'safe'}
            </StatusBadge>
            <StatusBadge variant="neutral">{change.kind}</StatusBadge>
            <span className="change-path">{change.path}</span>
            {change.kind === 'type_changed' && (
              <span className="change-types">
                {change.oldType} -&gt; {change.newType}
              </span>
            )}
          </div>

          {change.breaking && (
            <div className="affected-box">
              <strong>Affected consumers:</strong>{' '}
              {change.affectedConsumers && change.affectedConsumers.length > 0 ? (
                <ul className="affected-list">
                  {change.affectedConsumers.map((consumer, idx) => (
                    <li key={`${consumer.consumer || consumer.name}-${idx}`}>
                      <strong>{consumer.name}</strong>{' '}
                      <StatusBadge variant="neutral">{consumer.type}</StatusBadge>
                      {change.path === '(root)' ? (
                        <span className="change-types"> — entire response changed at (root)</span>
                      ) : consumer.matchedFields && consumer.matchedFields.length > 0 ? (
                        <span className="change-types">
                          {' '}
                          — uses <code>{consumer.matchedFields.join(', ')}</code>
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="change-types">No registered consumers match this field.</span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
