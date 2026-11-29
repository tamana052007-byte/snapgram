import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Archive, ArrowUpRight, Check, ChevronLeft, ChevronRight, Edit3, Heart, Plus, Repeat2, Settings2, Trash2, UserPlus, Users, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import PostCard from '../components/PostCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';
import { getMediaFilter, getPhotoEditStyle } from '../mediaFilters.js';
import StoryStickers from '../components/StoryStickers.jsx';

export default function Profile() {
  const { username } = useParams();
  const [searchParams] = useSearchParams();
  const { user: currentUser, setUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [selectedProfileTab, setSelectedProfileTab] = useState('posts');
  const [error, setError] = useState('');
  const [modal, setModal] = useState('');
  const [connections, setConnections] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [edit, setEdit] = useState({ name: '', bio: '', avatar: '', website: '' });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [highlights, setHighlights] = useState([]);
  const [activeHighlight, setActiveHighlight] = useState(null);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const load = async (isActive) => {
    try {
      const data = await api(`/users/${encodeURIComponent(username)}`);
      const [postData, highlightData] = await Promise.all([
        api(`/posts/user/${data.user._id}`),
        data.canViewContent ? api(`/stories/highlights/${encodeURIComponent(username)}`) : Promise.resolve({ highlights: [] })
      ]);
      if (!isActive()) return;
      setProfile(data);
      setFollowing(data.isFollowing);
      setEdit({ name: data.user.name, bio: data.user.bio || '', avatar: data.user.avatar || '', website: data.user.website || '' });
      setPosts(postData.posts);
      setHighlights(highlightData.highlights);
    } catch (err) {
      if (isActive()) setError(err.message);
    }
  };
  useEffect(() => {
    let active = true;
    setProfile(null);
    setPosts([]);
    setSelectedProfileTab('posts');
    setSelectedPost(null);
    setError('');
    load(() => active);
    return () => { active = false; };
  }, [username]);
  useEffect(() => {
    const sharedPostId = searchParams.get('post');
    if (!sharedPostId) return;
    const sharedPost = posts.find((post) => post._id === sharedPostId);
    if (sharedPost) setSelectedPost(sharedPost);
  }, [posts, searchParams]);
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return undefined;
    }
    const preview = URL.createObjectURL(avatarFile);
    setAvatarPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [avatarFile]);

  const updateFollow = async () => {
    setFollowBusy(true);
    try {
      const data = await api(`/follows/${profile.user._id}`, { method: 'POST' });
      const followerDelta = Number(data.following) - Number(following);
      setFollowing(data.following);
      setProfile((state) => ({
        ...state,
        isFollowing: data.following,
        requested: Boolean(data.requested),
        canViewContent: state.isPrivate ? data.following : true,
        stats: { ...state.stats, followers: state.stats.followers + followerDelta }
      }));
    } catch (err) { setError(err.message); }
    finally { setFollowBusy(false); }
  };
  const openConnections = async (kind) => {
    setModal(kind);
    try { setConnections((await api(`/users/${username}/${kind}`)).users); }
    catch (err) { setError(err.message); }
  };
  const saveProfile = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      let avatar = edit.avatar;
      if (avatarFile) {
        const formData = new FormData();
        formData.append('file', avatarFile);
        avatar = (await api('/media', { method: 'POST', body: formData })).url;
      }
      const { user } = await api('/users/me', { method: 'PATCH', body: JSON.stringify({ ...edit, avatar }) });
      setProfile((state) => ({ ...state, user }));
      if (setUser) setUser(user);
      setEdit({ name: user.name, bio: user.bio || '', avatar: user.avatar || '', website: user.website || '' });
      setAvatarFile(null);
      setModal('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const selectAvatar = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(selected.type)) {
      setError('Choose a JPEG, PNG, GIF, or WebP profile photo.');
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setError('Choose a profile photo that is 20 MB or smaller.');
      return;
    }
    setError('');
    setAvatarFile(selected);
  };
  const removeHighlight = async () => {
    if (!activeHighlight || !window.confirm('Remove this highlight from your profile?')) return;
    try {
      await api(`/stories/highlights/${activeHighlight._id}`, { method: 'DELETE' });
      setHighlights((items) => items.filter((item) => item._id !== activeHighlight._id));
      setActiveHighlight(null);
    } catch (err) { setError(err.message); }
  };
  const manageCloseFriends = async () => {
    setModal('closeFriends');
    try {
      const [followed, close] = await Promise.all([
        api(`/users/${currentUser.username}/following`),
        api('/users/me/close-friends')
      ]);
      const selected = new Set(close.users.map((person) => person._id));
      setConnections(followed.users.map((person) => ({ ...person, selected: selected.has(person._id) })));
    } catch (err) { setError(err.message); }
  };
  const togglePerson = (id) => setConnections((list) => list.map((person) => person._id === id ? { ...person, selected: !person.selected } : person));
  const saveCloseFriends = async () => {
    try {
      await api('/users/me/close-friends', { method: 'PUT', body: JSON.stringify({ userIds: connections.filter((person) => person.selected).map((person) => person._id) }) });
      setModal('');
    } catch (err) { setError(err.message); }
  };
  if (!profile) return error ? <div className="profile-page"><Notice>{error}</Notice></div> : <div className="loading-inline"><span className="spinner" /> Finding this person...</div>;
  const { user, stats, isMe, requested, canViewContent } = profile;
  const visiblePosts = posts.filter((post) => selectedProfileTab === 'reels'
    ? post.mediaType === 'reel'
    : post.mediaType !== 'reel');
  return <div className="profile-page">
    <header className="profile-header">
      <Avatar user={user} size="profile" />
      <div className="profile-info"><div className="profile-name-row"><div><p className="eyebrow">A LITTLE ABOUT</p><h1>{user.name}</h1><span className="profile-username">@{user.username}</span></div>
        {isMe ? <div className="profile-buttons"><Link className="button button-light profile-archive-link" to="/archive"><Archive size={14} /> Story archive</Link><Link className="button button-light" to="/posts/library">Drafts &amp; archive</Link><button className="button button-light" onClick={() => { setError(''); setModal('edit'); }}><Edit3 size={15} /> Edit profile</button><button className="icon-button settings-button" onClick={manageCloseFriends} aria-label="Close Friends settings"><Settings2 size={19} /></button></div> : <div className="profile-buttons"><button className={`button ${following || requested ? 'button-light' : 'button-dark'}`} onClick={updateFollow} disabled={followBusy}>{followBusy ? 'Please wait…' : following ? <><Check size={15} /> Following</> : requested ? 'Requested' : <><UserPlus size={15} /> Follow</>}</button><Link className="button button-light" to={`/messages/${encodeURIComponent(user.username)}`}>Message</Link></div>}
      </div>
      </div>
      <div className="profile-stats"><span><b>{stats.posts}</b> posts</span>{user.isPrivate && !canViewContent
        ? <><span><b>{stats.followers}</b> followers</span><span><b>{stats.following}</b> following</span></>
        : <><button onClick={() => openConnections('followers')}><b>{stats.followers}</b> followers</button><button onClick={() => openConnections('following')}><b>{stats.following}</b> following</button></>}
      </div>
      {user.bio && <p className="profile-bio">{user.bio}</p>}
      {user.website && /^https?:\/\//i.test(user.website) && <a className="profile-website" href={user.website} target="_blank" rel="noopener noreferrer">{user.website.replace(/^https?:\/\//i, '')}</a>}
      {isMe && <button className="close-friends-trigger" onClick={manageCloseFriends}><Users size={14} /> Manage Close Friends</button>}
    </header>
    {(highlights.length > 0 || isMe) && <section className="profile-highlights">
      <div className="profile-highlights-heading"><span className="eyebrow">SAVED MOMENTS</span>{isMe && <Link to="/archive"><Plus size={13} /> New highlight</Link>}</div>
      <div className="highlight-list">
        {highlights.map((highlight) => <button className="highlight-bubble" type="button" key={highlight._id} disabled={!highlight.stories.length} onClick={() => { setActiveHighlight(highlight); setHighlightIndex(0); }}>
          <span>{(highlight.coverImageUrl || highlight.stories[0]?.imageUrl) && <img src={highlight.coverImageUrl || highlight.stories[0]?.imageUrl} alt="" style={{ filter: getMediaFilter(highlight.stories[0]?.filter) }} />}</span><b>{highlight.title}</b>
        </button>)}
        {isMe && !highlights.length && <Link className="highlight-bubble highlight-add-bubble" to="/archive"><span><Plus size={21} /></span><b>Add a highlight</b></Link>}
      </div>
    </section>}
    <div className="profile-divider"><span>THE MOMENTS</span><i /></div>
    {error && <Notice>{error}</Notice>}
    {canViewContent && <div className="profile-media-tabs" role="tablist" aria-label="Profile media">
      <button type="button" role="tab" aria-selected={selectedProfileTab === 'posts'} className={selectedProfileTab === 'posts' ? 'selected' : ''} onClick={() => setSelectedProfileTab('posts')}>Posts <span>{posts.filter((post) => post.mediaType !== 'reel').length}</span></button>
      <button type="button" role="tab" aria-selected={selectedProfileTab === 'reels'} className={selectedProfileTab === 'reels' ? 'selected' : ''} onClick={() => setSelectedProfileTab('reels')}>Reels <span>{posts.filter((post) => post.mediaType === 'reel').length}</span></button>
    </div>}
    {!canViewContent ? <EmptyState title="This account is private" message={requested ? 'Your follow request is waiting for approval.' : 'Follow this account to see their posts and moments.'} /> : visiblePosts.length ? <div className="profile-grid">{visiblePosts.map((post) => <button className={`profile-tile ${post.profileRepost ? 'profile-tile-reposted' : ''}`} key={post._id} onClick={() => setSelectedPost(post)} aria-label={`${post.profileRepost ? 'Reposted post' : 'View post'}: ${post.caption || 'photo'}`}>{post.mediaType === 'reel' ? <video src={post.imageUrl} poster={post.coverImageUrl || undefined} muted playsInline preload="metadata" style={{ filter: getMediaFilter(post.filter) }} /> : <img src={post.imageUrl} alt={post.altText || post.caption || 'Shared photo'} loading="lazy" style={getPhotoEditStyle(post.filter, post.photoAdjustments, 1)} />}{post.profileRepost && <small className="profile-tile-repost-badge"><Repeat2 size={12} /> Reposted</small>}<span><Heart size={16} fill="currentColor" /> {!post.hideLikeCounts && (post.likes?.length || 0)}{post.profileRepost && <small><Repeat2 size={12} /> Reposted</small>}</span></button>)}</div> : <EmptyState title={selectedProfileTab === 'reels' ? 'No reels just yet' : 'A page waiting for moments'} message={selectedProfileTab === 'reels' ? (isMe ? 'Share a reel to give this tab its first short video.' : 'This person hasn’t shared any reels yet.') : (isMe ? 'Share your first photo or repost a favorite to fill your grid.' : 'This person hasn’t shared anything just yet.')} action={isMe && selectedProfileTab === 'posts' && <Link className="button button-dark" to="/create">Share your first <ArrowUpRight size={14} /></Link>} />}
    {selectedPost && <div className="modal-backdrop" onClick={() => setSelectedPost(null)}><div className="profile-post-modal" onClick={(event) => event.stopPropagation()}><div className="profile-post-modal-toolbar"><button className="icon-button profile-modal-close" onClick={() => setSelectedPost(null)} aria-label="Close post"><X size={19} /></button></div><PostCard initialPost={selectedPost} currentUser={currentUser} onUpdate={(id, changes) => setPosts((items) => items.map((item) => item._id === id ? { ...item, ...changes, ...(isMe && changes.reposted !== undefined ? { profileRepost: changes.reposted } : {}) } : item))} onDelete={(id) => { setPosts((items) => items.filter((item) => item._id !== id)); setSelectedPost(null); }} onArchive={(id) => { setPosts((items) => items.filter((item) => item._id !== id)); setSelectedPost(null); }} /></div></div>}
    {modal && <div className="modal-backdrop" onClick={() => setModal('')}><section className="modal-card" onClick={(event) => event.stopPropagation()}>
      <div className="modal-header"><h2>{modal === 'edit' ? 'Edit your profile' : modal === 'closeFriends' ? 'Your Close Friends' : modal === 'followers' ? 'Followers' : 'Following'}</h2><button className="icon-button" onClick={() => setModal('')} aria-label="Close"><X size={19} /></button></div>
      {modal === 'edit' ? <form className="form-stack modal-form" onSubmit={saveProfile}>
        <Notice>{error}</Notice>
        <div className="profile-avatar-edit"><Avatar user={{ ...user, ...edit, avatar: avatarPreview || edit.avatar }} size="lg" /><label className="gallery-pick-button">Choose a profile photo<input className="gallery-file-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={selectAvatar} /></label>{avatarFile && <small>{avatarFile.name}</small>}</div>
        <label>Your name<input value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} maxLength={60} required /></label>
        <label>Or profile picture URL<input type="url" value={edit.avatar} onChange={(event) => { setEdit({ ...edit, avatar: event.target.value }); setAvatarFile(null); }} placeholder="https://..." /></label>
        <label>Bio<textarea value={edit.bio} onChange={(event) => setEdit({ ...edit, bio: event.target.value })} maxLength={160} rows={3} /></label>
        <label>Website<input type="url" value={edit.website} onChange={(event) => setEdit({ ...edit, website: event.target.value })} maxLength={2048} placeholder="https://your-site.example" /></label>
        <button className="button button-dark" disabled={busy}>{busy ? 'Saving...' : 'Save changes'} <Check size={15} /></button>
      </form>
        : <><div className="connection-list">{connections.map((person) => <div className="connection-item" key={person._id}><Link to={`/profile/${person.username}`} onClick={() => setModal('')}><Avatar user={person} size="sm" /><span><b>{person.username}</b><small>{person.name}</small></span></Link>{modal === 'closeFriends' && <button onClick={() => togglePerson(person._id)} className={`check-toggle ${person.selected ? 'selected' : ''}`}>{person.selected ? <Check size={14} /> : '+'}</button>}</div>)}{!connections.length && <p className="empty-note">No one here yet.</p>}</div>{modal === 'closeFriends' && <button className="button button-dark full-button" onClick={saveCloseFriends}>Save list <Check size={15} /></button>}</>}
    </section></div>}
    {activeHighlight && (() => {
      const story = activeHighlight.stories[highlightIndex];
      return <div className="story-overlay" onClick={() => setActiveHighlight(null)} role="presentation">
        <button className="story-close" onClick={() => setActiveHighlight(null)} aria-label="Close highlight">×</button>
        <div className="story-viewer highlight-viewer" onClick={(event) => event.stopPropagation()}>
          <div className={`story-progress ${story.mediaType === 'video' ? 'video-story-progress' : ''}`}><span /></div>
          <div className="story-author"><Avatar size="xs" user={user} /><b>{user.username}</b><span>{activeHighlight.title}</span></div>
          {story.mediaType === 'video'
            ? <video className="story-media-video" src={story.imageUrl} autoPlay controls playsInline style={{ filter: getMediaFilter(story.filter) }} />
            : <img src={story.imageUrl} alt={activeHighlight.title} style={{ filter: getMediaFilter(story.filter) }} />}
          <StoryStickers stickers={story.stickers} />
          {story.mentions?.length > 0 && <div className="story-mentions">{story.mentions.map((mention) => `@${mention.username}`).join(' ')}</div>}
          {story.musicUrl && <audio className="story-hidden-audio" src={story.musicUrl} autoPlay loop aria-label="Story soundtrack" />}
          <button type="button" className="highlight-nav highlight-prev" aria-label="Previous highlight story" disabled={highlightIndex === 0} onClick={() => setHighlightIndex((index) => Math.max(0, index - 1))}><ChevronLeft size={20} /></button>
          <button type="button" className="highlight-nav highlight-next" aria-label="Next highlight story" disabled={highlightIndex >= activeHighlight.stories.length - 1} onClick={() => setHighlightIndex((index) => Math.min(activeHighlight.stories.length - 1, index + 1))}><ChevronRight size={20} /></button>
          {isMe && <button type="button" className="highlight-delete" onClick={removeHighlight} aria-label="Remove highlight"><Trash2 size={16} /></button>}
          {isMe && <Link className="highlight-edit-link" to="/archive" aria-label="Edit highlights"><Edit3 size={15} /></Link>}
        </div>
      </div>;
    })()}
  </div>;
}
