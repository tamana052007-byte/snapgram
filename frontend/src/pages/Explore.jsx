import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clapperboard, Compass, Heart, Play } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Notice from '../components/ui/Notice.jsx';
import BrandLogo from '../components/BrandLogo.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { getMediaFilter } from '../mediaFilters.js';

const demoVideo = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const reelPosters = [
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=700&q=85'
];
const previewReels = [
  { caption: 'A tiny bloom opening up 🌼', src: demoVideo },
  { caption: 'Take the scenic route.', src: demoVideo },
  { caption: 'A little sunshine for your scroll.', src: demoVideo },
  { caption: 'Let the day move at its own pace.', src: demoVideo },
  { caption: 'A few seconds outside is a reset.', src: demoVideo },
  { caption: 'The kind of moment you replay.', src: demoVideo }
];

export default function Explore() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [reels, setReels] = useState([]);
  const [recommendedUsers, setRecommendedUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    Promise.all([
      api('/posts/explore'),
      api('/posts/reels'),
      api('/users/discover?limit=8')
    ])
      .then(([exploreData, reelData, peopleData]) => {
        if (!active) return;
        setPosts(exploreData.posts);
        setReels(reelData.posts);
        setRecommendedUsers(peopleData.users);
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  if (!user) return <main className="public-explore">
    <header className="public-explore-nav"><BrandLogo /><Link to="/">Home</Link><Link className="button button-dark" to="/register">Join Snapgram <ArrowUpRight size={15} /></Link></header>
    <section className="public-explore-intro"><p className="eyebrow">A LITTLE INSPIRATION, AROUND EVERY CORNER</p><h1>Little moments,<br /><em>in motion.</em></h1><p>Explore quick clips from a community that notices the good things. Your next favorite moment is waiting.</p><Link className="button button-dark" to="/register">Come on in <ArrowUpRight size={16} /></Link></section>
    <div className="public-explore-grid public-reels-preview">{previewReels.map((reel, index) => <article className="public-explore-photo" key={`${reel.caption}-${index}`}>
      <video src={reel.src} poster={reelPosters[index % reelPosters.length]} controls muted loop playsInline preload="none" aria-label={reel.caption} />
      <span className="public-reel-caption"><Play size={13} fill="currentColor" /> {reel.caption}</span>
    </article>)}</div>
    <p className="public-explore-foot">COMMUNITY MOMENTS LIVE HERE · <Link to="/login">Already a member? Log in</Link></p>
  </main>;

  return <div className="explore-page explore-reels-page">
    <header className="page-heading"><div><p className="eyebrow">A WORLD OF LITTLE MOMENTS</p><h1>Find your next <em>favorite.</em></h1><p>Short moments, good energy, and no names in the way.</p></div><span className="heading-icon explore-heading-icon"><Compass size={23} /></span></header>
    {error && <Notice>{error}</Notice>}
    <div className="explore-reels-title"><div><p className="eyebrow">NOW PLAYING</p><h2>Reels to get lost in</h2></div><Link to="/reels">Open reels <ArrowUpRight size={14} /></Link></div>
    {loading
      ? <div className="loading-inline"><span className="spinner" /> Finding people and moments...</div>
      : <>
        {!!recommendedUsers.length && <section className="explore-recommendations">
          <div className="explore-reels-title"><div><p className="eyebrow">GOOD PEOPLE TO KNOW</p><h2>Recommended for you</h2></div><Link to="/search">Find more <ArrowUpRight size={14} /></Link></div>
          <div className="explore-people-row">{recommendedUsers.map((person) => <Link className="explore-person-card" key={person._id} to={`/profile/${encodeURIComponent(person.username)}`}>
            <Avatar user={person} size="md" /><b>{person.name}</b><small>@{person.username}</small>
          </Link>)}</div>
        </section>}
        {!!posts.length && <section className="explore-content-section">
          <div className="explore-reels-title"><div><p className="eyebrow">AROUND THE COMMUNITY</p><h2>Explore posts</h2></div><Link to="/search">Search posts <ArrowUpRight size={14} /></Link></div>
          <div className="explore-reel-grid">{posts.filter((post) => post.mediaType !== 'reel').map((post, index) => <Link className="explore-reel-card explore-post-card" key={post._id} to={`/profile/${encodeURIComponent(post.author.username)}?post=${post._id}`}>
            <div className="explore-reel-media"><img src={post.imageUrl} alt={post.altText || post.caption || 'Community post'} loading="lazy" style={{ filter: getMediaFilter(post.filter) }} /></div>
            <div className="explore-reel-caption"><p>{post.caption || 'A little moment from the community.'}</p>{!post.hideLikeCounts && <span><Heart size={13} fill="currentColor" /> {post.likes?.length || 0}</span>}</div>
          </Link>)}</div>
        </section>}
        <div className="explore-reels-title"><div><p className="eyebrow">NOW PLAYING</p><h2>Reels to get lost in</h2></div><Link to="/reels">Open reels <ArrowUpRight size={14} /></Link></div>
      {reels.length
        ? <div className="explore-reel-grid">{reels.map((post, index) => <article className="explore-reel-card" key={post._id}>
          <div className="explore-reel-media">
            <video src={post.imageUrl} poster={reelPosters[index % reelPosters.length]} controls playsInline preload="none" aria-label={post.caption || 'Community reel'} style={{ filter: getMediaFilter(post.filter) }} />
            <span className="explore-reel-badge"><Clapperboard size={12} /> REEL</span>
          </div>
          <div className="explore-reel-caption"><p>{post.caption || 'A little moment in motion.'}</p>{!post.hideLikeCounts && <span><Heart size={13} fill="currentColor" /> {post.likes?.length || 0}</span>}<Link to={`/profile/${encodeURIComponent(post.author.username)}?post=${post._id}`}>View creator</Link></div>
        </article>)}</div>
        : <div className="empty-note">No reels yet. Seed the demo community or share your first reel.</div>}
      {!posts.length && <div className="empty-note">No public posts to explore yet.</div>}
      </>}
  </div>;
}
