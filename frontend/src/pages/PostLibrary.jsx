import { useEffect, useState } from 'react';
import { Archive, Check, Edit3, FileText, RotateCcw, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';

const editValues = (post) => ({
  caption: post.caption || '',
  location: post.location || '',
  altText: post.altText || '',
  tags: (post.tags || []).map((tag) => `#${tag}`).join(' ')
});

export default function PostLibrary() {
  const [tab, setTab] = useState('drafts');
  const [drafts, setDrafts] = useState([]);
  const [archived, setArchived] = useState([]);
  const [editingId, setEditingId] = useState('');
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const posts = tab === 'drafts' ? drafts : archived;
  const setPosts = tab === 'drafts' ? setDrafts : setArchived;

  useEffect(() => {
    let active = true;
    Promise.all([api('/posts/drafts'), api('/posts/archived')])
      .then(([draftData, archiveData]) => {
        if (!active) return;
        setDrafts(draftData.posts);
        setArchived(archiveData.posts);
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, []);

  const updatePost = async (post, changes, removeFromList = false) => {
    setError('');
    setSuccess('');
    setBusy(post._id);
    try {
      const { post: updated } = await api(`/posts/${post._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ caption: post.caption || '', ...changes })
      });
      if (removeFromList) setPosts((items) => items.filter((item) => item._id !== post._id));
      else setPosts((items) => items.map((item) => item._id === post._id ? updated : item));
      setEditingId('');
      setEdit(null);
      setSuccess(tab === 'drafts' && changes.draft === false
        ? 'Your post is published.'
        : tab === 'archived' && changes.archived === false
          ? 'Your post has been restored.'
          : 'Your changes have been saved.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy('');
    }
  };

  const removePost = async (post) => {
    if (!window.confirm('Delete this post permanently?')) return;
    setError('');
    setSuccess('');
    setBusy(post._id);
    try {
      await api(`/posts/${post._id}`, { method: 'DELETE' });
      setPosts((items) => items.filter((item) => item._id !== post._id));
      if (editingId === post._id) {
        setEditingId('');
        setEdit(null);
      }
      setSuccess('Your post has been deleted.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy('');
    }
  };

  const beginEdit = (post) => {
    setEditingId(post._id);
    setEdit(editValues(post));
    setError('');
    setSuccess('');
  };

  const saveEdit = async (event, post) => {
    event.preventDefault();
    await updatePost(post, {
      ...edit,
      [tab === 'drafts' ? 'draft' : 'archived']: true
    });
  };

  return <div className="post-library-page">
    <header className="page-heading">
      <div>
        <p className="eyebrow">YOUR CONTENT, YOUR PACE</p>
        <h1>Drafts &amp; <em>archive.</em></h1>
        <p>Keep unfinished moments private or restore something you’ve archived.</p>
      </div>
      <Link className="button button-dark" to="/create"><FileText size={15} /> Create a post</Link>
    </header>
    {error && <Notice>{error}</Notice>}
    {success && <Notice type="success">{success}</Notice>}
    <div className="post-library-tabs" role="tablist" aria-label="Your post library">
      <button type="button" role="tab" aria-selected={tab === 'drafts'} className={tab === 'drafts' ? 'selected' : ''} onClick={() => { setTab('drafts'); setEditingId(''); setEdit(null); }}>
        <FileText size={15} /> Drafts <span>{drafts.length}</span>
      </button>
      <button type="button" role="tab" aria-selected={tab === 'archived'} className={tab === 'archived' ? 'selected' : ''} onClick={() => { setTab('archived'); setEditingId(''); setEdit(null); }}>
        <Archive size={15} /> Archived posts <span>{archived.length}</span>
      </button>
    </div>
    {posts.length ? <div className="post-library-grid">
      {posts.map((post) => <article className="post-library-card" key={post._id}>
        {post.mediaType === 'reel'
          ? <video src={post.imageUrl} poster={post.coverImageUrl || undefined} muted playsInline controls preload="metadata" />
          : <img src={post.imageUrl} alt={post.altText || post.caption || 'Saved post'} />}
        <div className="post-library-copy">
          <span className="post-library-kind">{tab === 'drafts' ? 'PRIVATE DRAFT' : 'ARCHIVED POST'}</span>
          <p>{post.caption || 'No caption yet.'}</p>
          <small>{new Date(post.updatedAt || post.createdAt).toLocaleDateString()}</small>
          {editingId === post._id && edit
            ? <form className="post-library-edit" onSubmit={(event) => saveEdit(event, post)}>
              <label>Caption<textarea value={edit.caption} onChange={(event) => setEdit((current) => ({ ...current, caption: event.target.value }))} maxLength={2200} rows={3} /></label>
              <label>Location<input value={edit.location} onChange={(event) => setEdit((current) => ({ ...current, location: event.target.value }))} maxLength={120} /></label>
              <label>Hashtags<input value={edit.tags} onChange={(event) => setEdit((current) => ({ ...current, tags: event.target.value }))} placeholder="#weekend #friends" /></label>
              <label>Alt text<textarea value={edit.altText} onChange={(event) => setEdit((current) => ({ ...current, altText: event.target.value }))} maxLength={1000} rows={2} /></label>
              <div><button className="button button-dark" type="submit" disabled={busy === post._id}>Save changes <Check size={14} /></button><button className="button button-light" type="button" onClick={() => { setEditingId(''); setEdit(null); }}>Cancel</button></div>
            </form>
            : <div className="post-library-actions">
              {tab === 'drafts'
                ? <button className="button button-dark" type="button" disabled={busy === post._id} onClick={() => updatePost(post, { draft: false }, true)}>Publish <Check size={14} /></button>
                : <button className="button button-dark" type="button" disabled={busy === post._id} onClick={() => updatePost(post, { archived: false }, true)}><RotateCcw size={14} /> Restore</button>}
              <button className="button button-light" type="button" disabled={busy === post._id} onClick={() => beginEdit(post)}><Edit3 size={14} /> Edit</button>
              <button className="button button-light" type="button" disabled={busy === post._id} onClick={() => removePost(post)}><Trash2 size={14} /> Delete</button>
            </div>}
        </div>
      </article>)}
    </div> : <EmptyState
      title={tab === 'drafts' ? 'No drafts right now' : 'Nothing archived yet'}
      message={tab === 'drafts'
        ? 'Save a post as a draft while you’re creating it. Drafts are visible only to you.'
        : 'Archived posts are hidden from your profile and feeds. Restore one whenever you like.'}
      action={tab === 'drafts' && <Link className="button button-light" to="/create">Start a post</Link>}
    />}
  </div>;
}
