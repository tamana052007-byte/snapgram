export default function Notice({ children, type = 'error' }) {
  if (!children) return null;
  return <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div>;
}
