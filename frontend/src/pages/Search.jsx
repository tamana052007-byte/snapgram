import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, UserRound } from 'lucide-react';
import { api } from '../api.js';
import Avatar from '../components/ui/Avatar.jsx';
import Notice from '../components/ui/Notice.jsx';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [result, setResult] = useState({ users: [], posts: [], reels: [], tags: [], locations: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setResult({ users: [], posts: [], reels: [], tags: [], locations: [] });
      setError('');
      return undefined;
    }
    let active = true;
    const timeout = window.setTimeout(() => {
      setError('');
      api(`/users/search?q=${encodeURIComponent(term)}`)
        .then((data) => { if (active) setResult(data); })
        .catch((requestError) => { if (active) setError(requestError.message); });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [query]);

  const changeQuery = (value) => {
    setQuery(value);
    setSearchParams(value.trim() ? { q: value } : {}, { replace: true });
  };
  const searchLink = (value) => `/search?q=${encodeURIComponent(value)}`;
  const photoPosts = result.posts.filter((post) => post.mediaType !== 'reel');

  return <div className="explore-page">
    <header className="page-heading"><div><p className="eyebrow">FIND YOUR PEOPLE</p><h1>Search <em>Snapgram.</em></h1></div><SearchIcon size={22} /></header>
    {error && <Notice>{error}</Notice>}
    <label className="settings-search"><SearchIcon size={16} /><input value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Search people, posts, reels, places, or hashtags" /></label>
    {query && <div className="search-results">
      {!!result.users.length && <section><h2>People</h2>{result.users.map((person) => <Link className="suggested-person" key={person._id} to={`/profile/${person.username}`}><Avatar user={person} size="sm" /><span><b>{person.username}</b><small>{person.name}</small></span><UserRound size={14} /></Link>)}</section>}
      {!!result.tags.length && <section><h2>Hashtags</h2><div className="search-discovery-chips">{result.tags.map((tag) => <Link key={tag} to={searchLink(`#${tag}`)}>#{tag}</Link>)}</div></section>}
      {!!result.locations.length && <section><h2>Locations</h2><div className="search-discovery-chips">{result.locations.map((location) => <Link key={location} to={searchLink(location)}>📍 {location}</Link>)}</div></section>}
      {!!photoPosts.length && <section><h2>Posts</h2><div className="profile-grid search-post-grid">{photoPosts.map((post) => <Link key={post._id} className="profile-tile" to={`/profile/${post.author.username}?post=${post._id}`}><img src={post.imageUrl} alt={post.altText || post.caption || 'Shared moment'} /></Link>)}</div></section>}
      {!!result.reels.length && <section><h2>Reels</h2><div className="profile-grid search-post-grid">{result.reels.map((post) => <Link key={post._id} className="profile-tile" to={`/profile/${post.author.username}?post=${post._id}`}><video src={post.imageUrl} poster={post.coverImageUrl || undefined} muted playsInline preload="metadata" /><span className="search-result-caption">{post.caption || 'Reel'}</span></Link>)}</div></section>}
      {!result.users.length && !result.posts.length && !result.tags.length && !result.locations.length && <p className="empty-note">No matches yet.</p>}
    </div>}
  </div>;
}
