import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, Bookmark, Clapperboard, Compass, House, LogOut, MessageCircle, Plus, Search, Settings, Shield, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from './ui/Avatar.jsx';
import BrandLogo from './BrandLogo.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => {
    try { await logout(); } finally { navigate('/login'); }
  };
  const links = [
    { to: '/', label: 'Home', icon: House, end: true },
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/create', label: 'Create', icon: Plus },
    { to: '/reels', label: 'Reels', icon: Clapperboard },
    { to: '/messages', label: 'Messages', icon: MessageCircle },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/saved', label: 'Saved', icon: Bookmark }
  ];
  return (
    <div className="app-shell">
      <header className="app-topbar">
        <BrandLogo />
        <div className="app-topbar-actions">
          <NavLink to={`/profile/${user.username}`} className="app-top-profile">
            <Avatar user={user} size="sm" /><span>{user.name}</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `app-settings-link ${isActive ? 'active' : ''}`} aria-label="Settings" title="Settings">
            <Settings size={17} />
          </NavLink>
          <button className="app-signout" onClick={signOut} aria-label="Sign out"><LogOut size={16} /><span>Sign out</span></button>
        </div>
      </header>
      <main className="main-content">{children || <Outlet />}</main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} aria-label={label} title={label} className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}><Icon size={21} strokeWidth={1.8} /></NavLink>)}
        <NavLink to={`/profile/${user.username}`} aria-label="Profile" title="Profile" className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}><UserRound size={21} strokeWidth={1.8} /></NavLink>
        {user.role === 'admin' && <NavLink to="/admin" aria-label="Admin" title="Admin" className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}><Shield size={20} strokeWidth={1.8} /></NavLink>}
      </nav>
    </div>
  );
}
