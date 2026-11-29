import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Clapperboard } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/PostCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';

export default function Reels() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [autoScroll, setAutoScroll] = useState(false);
  const feedRef = useRef(null);

  useEffect(() => {
    api('/posts/reels')
      .then(({ posts: reels }) => setPosts(reels))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const scrollToNext = (index) => {
    if (!autoScroll) return;
    feedRef.current?.querySelector(`[data-reel-index="${index + 1}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const updatePost = (id, changes) => setPosts((items) => items.map((post) => post._id === id ? { ...post, ...changes } : post));

  return <div className="reels-page">
    <header className="page-heading"><div><p className="eyebrow">SHORT FORM, BIG FEELING</p><h1>A few seconds of <em>you.</em></h1><p>Watch, appreciate, and leave a kind word.</p></div><button type="button" className={`reel-autoscroll ${autoScroll ? 'selected' : ''}`} aria-pressed={autoScroll} onClick={() => setAutoScroll((enabled) => !enabled)}><ArrowDown size={15} /> Auto-scroll {autoScroll ? 'on' : 'off'}</button></header>
    {error && <Notice>{error}</Notice>}
    {loading
      ? <div className="loading-inline"><span className="spinner" /> Finding your reels...</div>
      : posts.length
        ? <div className="reels-feed" ref={feedRef}>{posts.map((post, index) => <PostCard key={post._id} reelIndex={index} initialPost={post} currentUser={user} onUpdate={updatePost} onReelEnd={() => scrollToNext(index)} onNotInterested={(id) => setPosts((items) => items.filter((item) => item._id !== id))} onDelete={(id) => setPosts((items) => items.filter((item) => item._id !== id))} onArchive={(id) => setPosts((items) => items.filter((item) => item._id !== id))} />)}</div>
        : <EmptyState title="No reels just yet" message="When you or people you follow share a reel, it’ll be waiting here." />}
  </div>;
}
