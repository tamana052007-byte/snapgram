import { useEffect, useState } from 'react';
import { Shield, Trash2, UserRound, X } from 'lucide-react';
import { api } from '../api.js';
import Avatar from '../components/ui/Avatar.jsx';
import Notice from '../components/ui/Notice.jsx';
import { getMediaFilter, getPhotoEditStyle } from '../mediaFilters.js';

export default function Admin() {
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingReport, setUpdatingReport] = useState('');
  const load = () => Promise.all([api('/admin/users'), api('/admin/posts'), api('/admin/reports')])
    .then(([userData, postData, reportData]) => {
      setUsers(userData.users);
      setPosts(postData.posts);
      setReports(reportData.reports);
    })
    .catch((err) => setError(err.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  const removeUser = async (id) => {
    if (!window.confirm('Remove this account and all of its content?')) return;
    try { await api(`/admin/users/${id}`, { method: 'DELETE' }); setUsers((list) => list.filter((item) => item._id !== id)); setPosts((list) => list.filter((post) => post.author?._id !== id)); }
    catch (err) { setError(err.message); }
  };
  const removePost = async (post) => {
    if (!window.confirm('Remove this post from the community?')) return;
    try { await api(`/admin/posts/${post._id}`, { method: 'DELETE' }); setPosts((list) => list.filter((item) => item._id !== post._id)); }
    catch (err) { setError(err.message); }
  };
  const updateReport = async (report) => {
    const status = report.status === 'open' ? 'reviewed' : 'resolved';
    setUpdatingReport(report._id);
    setError('');
    try {
      const { report: updated } = await api(`/admin/reports/${report._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setReports((items) => items.map((item) => item._id === updated._id ? { ...item, status: updated.status } : item));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingReport('');
    }
  };
  return <div className="admin-page"><header className="page-heading"><div><p className="eyebrow">COMMUNITY CARE</p><h1>Good <em>stewardship.</em></h1><p>Keep this corner a kind place to be.</p></div><span className="heading-icon"><Shield size={23} /></span></header>
    <div className="admin-summary"><div><span><UserRound size={17} /></span><small>COMMUNITY MEMBERS</small><b>{users.length}</b></div><div><span><Shield size={17} /></span><small>SHARED MOMENTS</small><b>{posts.length}</b></div><div><span><Shield size={17} /></span><small>OPEN REPORTS</small><b>{reports.filter((report) => report.status === 'open').length}</b></div></div>
    <div className="admin-tabs"><button className={tab === 'users' ? 'selected' : ''} onClick={() => setTab('users')}>People <span>{users.length}</span></button><button className={tab === 'posts' ? 'selected' : ''} onClick={() => setTab('posts')}>Posts <span>{posts.length}</span></button><button className={tab === 'reports' ? 'selected' : ''} onClick={() => setTab('reports')}>Reports <span>{reports.length}</span></button></div>
    {error && <Notice>{error}</Notice>}
    {loading ? <div className="loading-inline"><span className="spinner" /> Loading the community...</div> : tab === 'users'
      ? <div className="admin-table"><div className="table-heading"><span>PERSON</span><span>EMAIL</span><span>ROLE</span><span>ACTION</span></div>{users.map((person) => <div className="table-row" key={person._id}><span className="table-person"><Avatar user={person} size="xs" /><span><b>{person.name}</b><small>@{person.username}</small></span></span><span>{person.email}</span><span className={`role-badge ${person.role}`}>{person.role}</span><span><button className="danger-icon" onClick={() => removeUser(person._id)} aria-label={`Remove ${person.username}`}><Trash2 size={16} /></button></span></div>)}</div>
      : tab === 'posts'
        ? <div className="admin-table">{posts.map((post) => <div className="moderation-row" key={post._id}>{post.mediaType === 'reel' ? <video src={post.imageUrl} muted playsInline preload="metadata" style={{ filter: getMediaFilter(post.filter) }} /> : <img src={post.imageUrl} alt="" style={getPhotoEditStyle(post.filter, post.photoAdjustments)} />}<span><b>@{post.author?.username}</b><small>{post.caption || 'No caption'} · {post.likes?.length || 0} appreciations</small></span><button className="danger-icon" onClick={() => removePost(post)} aria-label="Remove post"><X size={17} /></button></div>)}</div>
        : <div className="admin-table">{reports.length ? reports.map((report) => <div className="report-admin-row" key={report._id}>
          <span className="report-admin-person"><b>@{report.reportedUser?.username || 'deleted-account'}</b><small>Reported by @{report.reporter?.username || 'deleted-account'}</small></span>
          <span className="report-admin-details"><b>{report.reason.replaceAll('_', ' ')}</b><small>{report.post ? `Post by @${report.post.author?.username || 'deleted-account'}: ${report.post.caption || 'No caption'}` : report.details || 'No additional details'}</small>{report.post && report.details && <small>{report.details}</small>}</span>
          <time>{new Date(report.createdAt).toLocaleDateString()}</time>
          <button className="report-status-control" type="button" onClick={() => updateReport(report)} disabled={report.status === 'resolved' || updatingReport === report._id}>
            {updatingReport === report._id ? 'Saving...' : report.status === 'open' ? 'Mark reviewed' : report.status === 'reviewed' ? 'Resolve' : 'Resolved'}
          </button>
        </div>) : <p className="report-empty">No reports to review.</p>}</div>}
    <p className="admin-warning"><Shield size={14} /> Admin actions are permanent and affect the community.</p>
  </div>;
}
