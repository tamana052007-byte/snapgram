import { useEffect, useState } from 'react';
import { Bookmark, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/PostCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';

export default function Saved() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [activeCollection, setActiveCollection] = useState('');
  const [collectionName, setCollectionName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingCollection, setSavingCollection] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api('/posts/saved'), api('/posts/saved/collections')])
      .then(([savedData, collectionData]) => {
        if (!active) return;
        setPosts(savedData.posts);
        setCollections(collectionData.collections);
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const request = activeCollection
      ? api(`/posts/saved/collections/${encodeURIComponent(activeCollection)}`)
      : api('/posts/saved');
    request
      .then(({ posts: items }) => { if (active) setPosts(items); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [activeCollection]);

  const createCollection = async (event) => {
    event.preventDefault();
    if (!collectionName.trim()) return;
    setError('');
    setSavingCollection(true);
    try {
      const { collection } = await api('/posts/saved/collections', {
        method: 'POST',
        body: JSON.stringify({ name: collectionName })
      });
      setCollections((items) => [collection, ...items]);
      setCollectionName('');
      setActiveCollection(collection._id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingCollection(false);
    }
  };

  const renameCollection = async (collection) => {
    const name = window.prompt('New collection name', collection.name);
    if (name === null || !name.trim()) return;
    setError('');
    try {
      const { collection: updated } = await api(`/posts/saved/collections/${collection._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name })
      });
      setCollections((items) => items.map((item) => item._id === updated._id
        ? { ...item, ...updated }
        : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteCollection = async (collection) => {
    if (!window.confirm(`Delete “${collection.name}”? Saved posts will remain in All saved.`)) return;
    setError('');
    try {
      await api(`/posts/saved/collections/${collection._id}`, { method: 'DELETE' });
      setCollections((items) => items.filter((item) => item._id !== collection._id));
      if (activeCollection === collection._id) setActiveCollection('');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const addToCollection = async (postId, collectionId) => {
    if (!collectionId) return;
    setError('');
    try {
      await api(`/posts/saved/collections/${collectionId}/posts/${postId}`, { method: 'POST' });
      setCollections((items) => items.map((item) => item._id === collectionId
        ? { ...item, postCount: item.postCount + 1 }
        : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeFromCollection = async (postId) => {
    setError('');
    try {
      await api(`/posts/saved/collections/${activeCollection}/posts/${postId}`, { method: 'DELETE' });
      setPosts((items) => items.filter((item) => item._id !== postId));
      setCollections((items) => items.map((item) => item._id === activeCollection
        ? { ...item, postCount: Math.max(0, item.postCount - 1) }
        : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const refreshCollections = async () => {
    try {
      const { collections: items } = await api('/posts/saved/collections');
      setCollections(items);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return <div className="saved-page">
    <header className="page-heading"><div><p className="eyebrow">JUST FOR YOU</p><h1>Your <em>keepsakes.</em></h1><p>The things you wanted to come back to.</p></div><span className="heading-icon"><Bookmark size={22} /></span></header>
    {error && <Notice>{error}</Notice>}
    <section className="saved-collections">
      <div className="saved-collection-tabs">
        <button type="button" className={!activeCollection ? 'selected' : ''} onClick={() => setActiveCollection('')}>All saved</button>
        {collections.map((collection) => <div className={`saved-collection-tab ${activeCollection === collection._id ? 'selected' : ''}`} key={collection._id}>
          <button type="button" onClick={() => setActiveCollection(collection._id)}>{collection.name}<small>{collection.postCount}</small></button>
          <button type="button" className="saved-collection-action" onClick={() => renameCollection(collection)} aria-label={`Rename ${collection.name}`}><Pencil size={12} /></button>
          <button type="button" className="saved-collection-action" onClick={() => deleteCollection(collection)} aria-label={`Delete ${collection.name}`}><Trash2 size={12} /></button>
        </div>)}
      </div>
      <form className="saved-create-collection" onSubmit={createCollection}>
        <input value={collectionName} onChange={(event) => setCollectionName(event.target.value)} placeholder="New collection name" maxLength={60} aria-label="New collection name" />
        <button className="button button-light" type="submit" disabled={!collectionName.trim() || savingCollection}>
          <FolderPlus size={15} />{savingCollection ? 'Creating...' : 'Create collection'}
        </button>
      </form>
    </section>
    {loading ? <div className="loading-inline"><span className="spinner" /> Gathering your keepsakes...</div>
      : posts.length ? <div className="post-list saved-list">{posts.map((post) => <div className="saved-post-item" key={post._id}>
        <PostCard
          initialPost={post}
          currentUser={user}
          onUpdate={(id, update) => {
            if (update.saved === false) {
              setPosts((items) => items.filter((item) => item._id !== id));
              refreshCollections();
            }
          }}
          onDelete={(id) => setPosts((items) => items.filter((item) => item._id !== id))}
          onArchive={(id) => setPosts((items) => items.filter((item) => item._id !== id))}
        />
        {activeCollection
          ? <button className="saved-remove-from-collection" type="button" onClick={() => removeFromCollection(post._id)}>Remove from this collection</button>
          : <label className="saved-add-to-collection">Add to collection
            <select defaultValue="" onChange={(event) => { addToCollection(post._id, event.target.value); event.target.value = ''; }}>
              <option value="" disabled>Choose a collection</option>
              {collections.map((collection) => <option key={collection._id} value={collection._id}>{collection.name}</option>)}
            </select>
          </label>}
      </div>)}</div>
      : <EmptyState title={activeCollection ? 'This collection is empty' : 'Nothing tucked away yet'} message={activeCollection ? 'Save a post to this collection to keep it close.' : 'Save a post you love and it’ll be waiting right here.'} />}
  </div>;
}
