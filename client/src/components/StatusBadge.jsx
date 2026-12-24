export default function StatusBadge({ variant = 'neutral', method, children }) {
  const classes = method
    ? `badge badge-method-${method.toLowerCase()}`
    : `badge badge-${variant}`;

  return <span className={classes}>{children}</span>;
}
