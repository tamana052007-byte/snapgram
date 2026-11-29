import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Stories from '../components/Stories.jsx';
import PostCard from '../components/PostCard.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';

export default function Feed() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = () => Promise.all([api('/posts/feed'), api('/users/discover')])
    .then(([postData, peopleData]) => { setPosts(postData.posts); setPeople(peopleData.users.slice(0, 4)); })
    .catch((err) => setError(err.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  const removePost = (id) => setPosts((items) => items.filter((post) => post._id !== id));
  return <div className="page-grid">
    <section className="feed-column">
      <header className="page-heading"><div><p className="eyebrow">YOUR LITTLE CORNER</p><h1>Good morning, {user.name.split(' ')[0]} <span className="heading-sparkle">✳</span></h1><p>Here’s what your people have been up to.</p></div><button className="button button-dark compact-button" onClick={() => navigate('/create')}>Share a moment <ArrowUpRight size={15} /></button></header>
      <Stories onCreate={() => navigate('/create?story=1')} />
      <div className="feed-title"><h2>For you</h2><span>THE LATEST FROM YOUR PEOPLE</span></div>
      {error && <Notice>{error}</Notice>}
      {loading ? <div className="loading-inline"><span className="spinner" /> Gathering your feed...</div> : posts.length ? <div className="post-list">{posts.map((post) => <PostCard key={post._id} initialPost={post} currentUser={user} onDelete={removePost} onArchive={removePost} />)}</div> : <EmptyState title="A fresh start" message="Follow a few people or share your first photo to get your feed going." action={<Link className="button button-light" to="/explore">Find your people <Compass size={15} /></Link>} />}
    </section>
    <aside className="right-rail">
      <div className="welcome-card"><span className="welcome-ornament">✳</span><p className="eyebrow">A GENTLE REMINDER</p><h3>Life looks good<br />from where you are.</h3><span>Take a picture. Keep the feeling.</span></div>
      <section className="suggestions"><div className="suggestions-title"><div><p className="eyebrow">GOOD COMPANY</p><h3>People to know</h3></div><Link to="/explore" aria-label="Explore people"><ArrowUpRight size={17} /></Link></div>
        {people.length ? people.map((person) => <Link className="suggested-person" key={person._id} to={`/profile/${person.username}`}><Avatar user={person} size="sm" /><span><b>{person.username}</b><small>{person.name}</small></span><ArrowUpRight size={14} /></Link>) : <p className="rail-muted">Your community is right around the corner.</p>}
      </section>
      <div className="rail-footer"><Sparkles size={14} /> MADE OF LITTLE MOMENTS<br /><span>© Snapgram · Share kindly</span></div>
    </aside>
  </div>;
}
