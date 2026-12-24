export default function AuthShowcase() {
  return (
    <aside className="auth-showcase">
      <span className="auth-eyebrow">Breaking-change detector</span>
      <h2>Catch breaking API changes before your screens break.</h2>
      <p>
        Compare new sample JSON payloads against approved baselines and instantly see which
        frontend screens or backend services are affected.
      </p>

      <div className="diff-preview" aria-hidden="true">
        <div className="diff-preview-head">
          <span>GET /api/orders</span>
          <span>v2 check</span>
        </div>
        <div className="diff-preview-body">
          <div className="diff-line diff-line-removed">
            <span>- user.email (removed)</span>
            <span>Checkout UI</span>
          </div>
          <div className="diff-line diff-line-changed">
            <span>~ items[].id (num → str)</span>
            <span>Orders Svc</span>
          </div>
          <div className="diff-line diff-line-added">
            <span>+ loyaltyPoints (added)</span>
            <span>safe</span>
          </div>
        </div>
      </div>

      <ul className="auth-features">
        <li>✓ Parent-object, array, and (root) impact matching</li>
        <li>✓ Atomic baseline approval with 409 stale-check protection</li>
        <li>✓ Isolated user workspaces backed by bcrypt + JWT</li>
      </ul>
    </aside>
  );
}
