export default function Avatar({ user, size = 'md', ring = false, onClick }) {
  const initials = (user?.name || user?.username || '?').slice(0, 1).toUpperCase();
  return <span onClick={onClick} className={`avatar avatar-${size} ${ring ? 'avatar-ring' : ''}`}>
    {user?.avatar ? <img src={user.avatar} alt="" /> : <span>{initials}</span>}
  </span>;
}
