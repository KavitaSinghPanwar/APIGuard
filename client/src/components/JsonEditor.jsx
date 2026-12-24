const MAX_BYTES = 1_000_000;

export function parseJsonInput(text) {
  if (!text || !text.trim()) {
    return { valid: false, error: 'JSON payload is required.', bytes: 0 };
  }

  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_BYTES) {
    return {
      valid: false,
      error: `Payload is ${(bytes / 1_000_000).toFixed(2)} MB. Maximum allowed size is 1 MB.`,
      bytes,
    };
  }

  try {
    const value = JSON.parse(text);
    return { valid: true, value, error: null, bytes };
  } catch (err) {
    return { valid: false, error: `Invalid JSON: ${err.message}`, bytes };
  }
}

export default function JsonEditor({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 9,
  required = false,
}) {
  const hasText = value.trim().length > 0;
  const parsed = hasText ? parseJsonInput(value) : { valid: true, error: null, bytes: 0 };
  const kb = (parsed.bytes / 1024).toFixed(1);
  const pct = Math.min(100, (parsed.bytes / MAX_BYTES) * 100);

  function handleFormat() {
    const result = parseJsonInput(value);
    if (result.valid) {
      onChange(JSON.stringify(result.value, null, 2));
    }
  }

  return (
    <div className="field">
      <div className={`json-shell ${hasText && !parsed.valid ? 'invalid-json' : ''}`}>
        <div className="json-toolbar">
          <label htmlFor={id}>
            <span className={`json-dot ${hasText && !parsed.valid ? 'is-invalid' : ''}`} />
            <span>{label}</span>
          </label>
          <div className="form-actions">
            <span className="json-meta">{kb} KB / 1000 KB</span>
            <button
              type="button"
              className="json-format-btn"
              onClick={handleFormat}
              disabled={!hasText || !parsed.valid}
            >
              Format JSON
            </button>
          </div>
        </div>
        <textarea
          id={id}
          className="json-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          spellCheck={false}
          required={required}
        />
        <div className="json-progress">
          <div
            className={`json-progress-bar ${parsed.bytes > MAX_BYTES ? 'is-over' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      {hasText && !parsed.valid && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
          {parsed.error}
        </div>
      )}
    </div>
  );
}
