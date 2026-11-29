import { useEffect, useRef, useState } from 'react';
import { Archive, Bookmark, Check, ChevronLeft, ChevronRight, Edit3, Eye, Flag, Gauge, Heart, MessageCircle, MoreHorizontal, Music2, Pin, Repeat2, Send, ThumbsDown, ThumbsUp, Trash2, UserPlus, WandSparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { getMediaFilter, getPhotoEditStyle } from '../mediaFilters.js';
import Avatar from './ui/Avatar.jsx';
import Notice from './ui/Notice.jsx';
import MusicLyrics from './MusicLyrics.jsx';

const ago = (date) => {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
};

const sharePost = async (post) => {
  const url = `${window.location.origin}/profile/${encodeURIComponent(post.author.username)}?post=${post._id}`;
  if (navigator.share) {
    await navigator.share({ title: 'Snapgram', text: post.caption || 'A moment shared on Snapgram', url });
    return 'Shared successfully.';
  }
  if (!navigator.clipboard?.writeText) throw new Error('Sharing is not available in this browser.');
  await navigator.clipboard.writeText(url);
  return 'Link copied to clipboard.';
};

export default function PostCard({ initialPost, currentUser, onUpdate, onDelete, onArchive, onReelEnd, onNotInterested, reelIndex }) {
  const [post, setPost] = useState(initialPost);
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [showComments, setShowComments] = useState(false);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [showPostMenu, setShowPostMenu] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [doubleTapFeedback, setDoubleTapFeedback] = useState(false);
  const [edit, setEdit] = useState(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [followBusy, setFollowBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const videoRef = useRef(null);
  const viewTracked = useRef(false);
  const lastTap = useRef(0);
  const lastDoubleTapLike = useRef(0);

  useEffect(() => {
    setPost(initialPost);
    setActiveMediaIndex(0);
  }, [initialPost]);
  useEffect(() => {
    if (!doubleTapFeedback) return undefined;
    const timer = window.setTimeout(() => setDoubleTapFeedback(false), 700);
    return () => window.clearTimeout(timer);
  }, [doubleTapFeedback]);

  const updatePostState = (changes) => setPost((previous) => ({ ...previous, ...changes }));
  const publishChanges = (changes) => {
    updatePostState(changes);
    onUpdate?.(post._id, changes);
  };
  const like = async () => {
    const data = await api(`/posts/${post._id}/like`, { method: 'POST' });
    publishChanges({ liked: data.liked, likes: Array(data.likesCount).fill(null) });
  };
  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 320 && now - lastDoubleTapLike.current > 600) {
      lastDoubleTapLike.current = now;
      setDoubleTapFeedback(true);
      if (!post.liked) like().catch((err) => setError(err.message));
    }
    lastTap.current = now;
  };
  const save = async () => {
    const data = await api(`/posts/${post._id}/save`, { method: 'POST' });
    publishChanges({ saved: data.saved });
  };
  const repost = async () => {
    const data = await api(`/posts/${post._id}/repost`, { method: 'POST' });
    publishChanges({ reposted: data.reposted, repostsCount: data.repostsCount });
  };
  const setInterest = async (preference) => {
    const data = await api(`/posts/${post._id}/interest/${preference}`, { method: 'POST' });
    publishChanges({ interested: data.interested, notInterested: data.notInterested });
    if (preference === 'not-interested' && data.notInterested) onNotInterested?.(post._id);
  };
  const trackView = async () => {
    if (post.mediaType !== 'reel' || viewTracked.current) return;
    viewTracked.current = true;
    try {
      const { viewCount } = await api(`/posts/${post._id}/view`, { method: 'POST' });
      publishChanges({ viewCount });
    } catch (err) {
      viewTracked.current = false;
      setError(err.message);
    }
  };
  const followCreator = async () => {
    if (followBusy) return;
    setFollowBusy(true);
    setError('');
    try {
      const result = await api(`/follows/${post.author._id}`, { method: 'POST' });
      publishChanges({ creatorFollowing: result.following, creatorRequested: Boolean(result.requested) });
    } catch (err) {
      setError(err.message);
    } finally {
      setFollowBusy(false);
    }
  };
  const toggleComments = async () => {
    if (!showComments && !comments.length) {
      try { setComments((await api(`/posts/${post._id}`)).comments); }
      catch (err) { setError(err.message); }
    }
    setShowComments(!showComments);
  };
  const submitComment = async (event) => {
    event.preventDefault();
    if (!comment.trim()) return;
    try {
      const { comment: created } = await api(`/posts/${post._id}/comments`, { method: 'POST', body: JSON.stringify({ text: comment, parent: replyTo?._id }) });
      setComments((items) => [...items, created]);
      setComment('');
      setReplyTo(null);
    } catch (err) { setError(err.message); }
  };
  const likeComment = async (commentId) => {
    try {
      const data = await api(`/posts/comments/${commentId}/like`, { method: 'POST' });
      setComments((items) => items.map((item) => item._id === commentId
        ? { ...item, liked: data.liked, likesCount: data.likesCount }
        : item));
    } catch (err) { setError(err.message); }
  };
  const remove = async () => {
    if (!window.confirm('Delete this post?')) return;
    try { await api(`/posts/${post._id}`, { method: 'DELETE' }); onDelete?.(post._id); }
    catch (err) { setError(err.message); }
  };
  const archivePost = async () => {
    setError('');
    try {
      const { post: updated } = await api(`/posts/${post._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ caption: post.caption || '', archived: true })
      });
      publishChanges({ archived: updated.archived });
      setShowPostMenu(false);
      onArchive?.(post._id);
    } catch (err) { setError(err.message); }
  };
  const togglePin = async () => {
    setError('');
    try {
      const { pinned } = await api(`/posts/${post._id}/pin`, { method: 'POST' });
      publishChanges({ pinned });
      setSuccess(pinned ? 'Pinned to your profile.' : 'Unpinned from your profile.');
      setShowPostMenu(false);
    } catch (err) { setError(err.message); }
  };
  const beginEdit = () => {
    setEdit({
      caption: post.caption || '',
      location: post.location || '',
      altText: post.altText || '',
      tags: (post.tags || []).map((tag) => `#${tag}`).join(' '),
      taggedUsers: (post.taggedUsers || []).map((person) => person.username ? `@${person.username}` : '').filter(Boolean).join(' '),
      coverImageUrl: post.coverImageUrl || '',
      hideLikeCounts: Boolean(post.hideLikeCounts),
      hideViewCounts: Boolean(post.hideViewCounts),
      commentsEnabled: post.commentsEnabled !== false
    });
    setShowPostMenu(false);
    setEditing(true);
  };
  const saveEdit = async (event) => {
    event.preventDefault();
    setSavingEdit(true);
    setError('');
    try {
      const { post: updated } = await api(`/posts/${post._id}`, {
        method: 'PATCH',
        body: JSON.stringify(edit)
      });
      const merged = {
        ...updated,
        liked: post.liked,
        saved: post.saved,
        reposted: post.reposted,
        interested: post.interested,
        notInterested: post.notInterested
      };
      setPost((previous) => ({ ...previous, ...merged }));
      onUpdate?.(post._id, merged);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };
  const share = async () => {
    setError('');
    try {
      setSuccess(await sharePost(post));
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  };
  const submitReport = async (event) => {
    event.preventDefault();
    setReporting(true);
    setError('');
    try {
      const { message } = await api(`/posts/${post._id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails })
      });
      setReportOpen(false);
      setReportDetails('');
      setSuccess(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setReporting(false);
    }
  };
  const changeSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2, 0.5];
    const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    setPlaybackSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };
  const mediaUrls = post.imageUrls?.length ? post.imageUrls : [post.imageUrl];
  const activeImageUrl = mediaUrls[Math.min(activeMediaIndex, mediaUrls.length - 1)];

  return <article className={`post-card ${post.mediaType === 'reel' ? 'post-card-reel' : ''}`} data-reel-index={reelIndex}>
    <header className="post-header">
      <Link to={`/profile/${post.author.username}`} className="post-author"><Avatar user={post.author} size="sm" /><span><b>{post.author.username}</b><small>{post.author.name}</small></span></Link>
      <div className="post-header-end"><time>{ago(post.createdAt)}</time><div className="post-menu-wrap"><button className="icon-button subtle" onClick={() => setShowPostMenu((open) => !open)} aria-label="Post options" aria-expanded={showPostMenu}><MoreHorizontal size={19} /></button>{showPostMenu && <div className="post-options-menu">{currentUser?._id === post.author._id ? <><button type="button" onClick={beginEdit}><Edit3 size={14} /> Edit post</button><button type="button" onClick={togglePin}><Pin size={14} /> {post.pinned ? 'Unpin from profile' : 'Pin to profile'}</button><button type="button" onClick={archivePost}><Archive size={14} /> Archive post</button><button type="button" onClick={remove}><Trash2 size={14} /> Delete post</button></> : <button type="button" onClick={() => { setShowPostMenu(false); setReportOpen(true); }}><Flag size={14} /> Report post</button>}</div>}</div></div>
    </header>
    {post.mediaType === 'reel'
      ? <video ref={videoRef} className="post-image post-video" src={activeImageUrl} poster={post.coverImageUrl || undefined} aria-label={post.caption || 'Shared reel'} controls playsInline preload="metadata" style={{ filter: getMediaFilter(post.filter) }} onPlay={trackView} onEnded={onReelEnd} />
      : <div className="post-media-carousel" onClick={handleMediaTap} onDoubleClick={(event) => event.preventDefault()}>
        <img className="post-image" src={activeImageUrl} alt={post.altText || post.caption || 'Shared photo'} loading="lazy" style={getPhotoEditStyle(post.filter, post.photoAdjustments)} />
        {mediaUrls.length > 1 && <>
          <button type="button" className="post-carousel-arrow previous" aria-label="Previous photo" disabled={activeMediaIndex === 0} onClick={(event) => { event.stopPropagation(); setActiveMediaIndex((index) => Math.max(0, index - 1)); }}><ChevronLeft size={20} /></button>
          <span className="post-carousel-count">{activeMediaIndex + 1} / {mediaUrls.length}</span>
          <button type="button" className="post-carousel-arrow next" aria-label="Next photo" disabled={activeMediaIndex >= mediaUrls.length - 1} onClick={(event) => { event.stopPropagation(); setActiveMediaIndex((index) => Math.min(mediaUrls.length - 1, index + 1)); }}><ChevronRight size={20} /></button>
        </>}
        {doubleTapFeedback && <Heart className="post-double-tap-heart" fill="currentColor" aria-hidden="true" />}
      </div>}
    <div className="post-controls">
      <div className="post-actions">
        <button className={`icon-button ${post.liked ? 'liked' : ''}`} onClick={() => like().catch((err) => setError(err.message))} aria-label={post.liked ? 'Unlike' : 'Like'}><Heart size={22} fill={post.liked ? 'currentColor' : 'none'} /></button>
        <button className="icon-button" onClick={toggleComments} aria-label="Comments"><MessageCircle size={21} /></button>
        <button className="icon-button" onClick={share} aria-label="Share"><Send size={20} /></button>
        <button className={`icon-button ${post.reposted ? 'reposted' : ''}`} onClick={() => repost().catch((err) => setError(err.message))} aria-label={post.reposted ? 'Undo repost' : 'Repost'}><Repeat2 size={20} /></button>
        <button className={`icon-button save-button ${post.saved ? 'saved' : ''}`} onClick={() => save().catch((err) => setError(err.message))} aria-label={post.saved ? 'Unsave' : 'Save'}><Bookmark size={21} fill={post.saved ? 'currentColor' : 'none'} /></button>
      </div>
      {!post.hideLikeCounts && <b className="likes-count">{post.likes?.length || 0} appreciations <span className="repost-count">{post.repostsCount ?? post.reposts?.length ?? 0} reposts</span></b>}
      {post.caption && <p className="post-caption"><b>{post.author.username}</b> {post.caption}</p>}
      {post.location && <p className="post-location"><b>📍 {post.location}</b></p>}
      {!!post.taggedUsers?.length && <p className="post-tagged-users">With {post.taggedUsers.map((person, index) => <span key={person._id}>{index > 0 ? ', ' : ''}<Link to={`/profile/${person.username}`}>@{person.username}</Link></span>)}</p>}
      {post.remixOf && <p className="remix-attribution"><WandSparkles size={13} /> Remix of {post.remixOf.author?.username ? <Link to={`/profile/${post.remixOf.author.username}`}>@{post.remixOf.author.username}’s reel</Link> : 'a Snapgram reel'}</p>}
      {!!post.tags?.length && <div className="post-tags">{post.tags.map((tag) => <Link key={tag} to={`/search?q=%23${encodeURIComponent(tag)}`}>#{tag}</Link>)}</div>}
      {post.mediaType === 'reel' && <>
        <div className="reel-tools">
          {!currentUser?._id || currentUser._id !== post.author._id
            ? <button type="button" className={`reel-tool-button ${post.creatorFollowing ? 'selected' : ''}`} onClick={followCreator} disabled={followBusy}>{post.creatorFollowing ? <Check size={14} /> : <UserPlus size={14} />}{followBusy ? 'Please wait…' : post.creatorFollowing ? 'Following' : post.creatorRequested ? 'Requested' : 'Follow creator'}</button>
            : null}
          {!post.hideViewCounts && <span className="reel-view-count"><Eye size={14} /> {post.viewCount || 0} views</span>}
          <button type="button" className="reel-tool-button" onClick={changeSpeed}><Gauge size={14} /> {playbackSpeed}×</button>
          <button type="button" className={`reel-tool-button ${post.interested ? 'selected' : ''}`} onClick={() => setInterest('interested').catch((err) => setError(err.message))}><ThumbsUp size={14} /> Interested</button>
          <button type="button" className={`reel-tool-button ${post.notInterested ? 'selected' : ''}`} onClick={() => setInterest('not-interested').catch((err) => setError(err.message))}><ThumbsDown size={14} /> Not for me</button>
          <Link className="reel-tool-button" to={`/create?remix=${post._id}`}><WandSparkles size={14} /> Remix</Link>
        </div>
      </>}
      {post.musicTitle && <p className="post-music"><Music2 size={14} /><span>{post.musicTitle}</span></p>}
      {post.musicUrl && <audio className="post-audio" controls src={post.musicUrl} aria-label={post.musicTitle || 'Post audio'} />}
      <MusicLyrics lyrics={post.musicLyrics} className="post-lyrics" />
      {(post.commentCount > 0 || comments.length > 0) && !showComments && <button className="comments-link" onClick={toggleComments}>View all {post.commentCount || comments.length} comments</button>}
      {showComments && <div className="comment-list">{comments.map((item) => <p key={item._id} className={item.parent ? 'comment-reply' : ''}>
        <Link className="comment-author" to={`/profile/${item.author.username}`}><b>{item.author.username}</b></Link> {item.text}
        <button type="button" className={`comment-like ${item.liked ? 'liked' : ''}`} onClick={() => likeComment(item._id)} aria-label={item.liked ? 'Unlike comment' : 'Like comment'}>
          <Heart size={12} fill={item.liked ? 'currentColor' : 'none'} /> {item.likesCount || 0}
        </button>
        {post.commentsEnabled !== false && <button type="button" className="comment-reply-button" onClick={() => { setReplyTo(item); setComment(`@${item.author.username} `); }}>Reply</button>}
      </p>)}</div>}
      {post.commentsEnabled !== false && <form className="comment-form" onSubmit={submitComment}><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder={replyTo ? `Replying to @${replyTo.author.username}` : 'Leave a little love...'} maxLength={500} aria-label="Write a comment" /><button disabled={!comment.trim()}>Post</button>{replyTo && <button type="button" onClick={() => { setReplyTo(null); setComment(''); }}>Cancel</button>}</form>}
      {editing && <form className="post-edit-form" onSubmit={saveEdit}>
        <label>Caption<textarea value={edit.caption} onChange={(event) => setEdit({ ...edit, caption: event.target.value })} maxLength={2200} rows={3} /></label>
        <label>Hashtags<input value={edit.tags} onChange={(event) => setEdit({ ...edit, tags: event.target.value })} placeholder="#weekend #friends" /></label>
        <label>Location<input value={edit.location} onChange={(event) => setEdit({ ...edit, location: event.target.value })} maxLength={120} /></label>
        <label>Tag people<input value={edit.taggedUsers} onChange={(event) => setEdit({ ...edit, taggedUsers: event.target.value })} placeholder="@maya @leo" /></label>
        {post.mediaType === 'reel' && <label>Reel cover URL<input type="url" value={edit.coverImageUrl} onChange={(event) => setEdit({ ...edit, coverImageUrl: event.target.value })} placeholder="https://..." /></label>}
        <label>Alt text<textarea value={edit.altText} onChange={(event) => setEdit({ ...edit, altText: event.target.value })} maxLength={1000} rows={2} /></label>
        <label><input type="checkbox" checked={edit.commentsEnabled} onChange={(event) => setEdit({ ...edit, commentsEnabled: event.target.checked })} /> Allow comments</label>
        <label><input type="checkbox" checked={edit.hideLikeCounts} onChange={(event) => setEdit({ ...edit, hideLikeCounts: event.target.checked })} /> Hide like counts</label>
        <label><input type="checkbox" checked={edit.hideViewCounts} onChange={(event) => setEdit({ ...edit, hideViewCounts: event.target.checked })} /> Hide view counts</label>
        <div><button className="button button-dark" type="submit" disabled={savingEdit}>{savingEdit ? 'Saving…' : 'Save changes'} <Check size={14} /></button><button className="button button-light" type="button" onClick={() => setEditing(false)} disabled={savingEdit}><X size={14} /> Cancel</button></div>
      </form>}
      {reportOpen && <div className="modal-backdrop" onClick={() => setReportOpen(false)}>
        <section className="modal-card chat-report-dialog" role="dialog" aria-modal="true" aria-labelledby={`report-post-title-${post._id}`} onClick={(event) => event.stopPropagation()}>
          <h2 id={`report-post-title-${post._id}`}>Report post</h2>
          <p>Tell us what concerns you about this post.</p>
          <form className="form-stack" onSubmit={submitReport}>
            <label>Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option value="spam">Spam</option><option value="harassment">Harassment</option><option value="inappropriate">Inappropriate content</option><option value="impersonation">Impersonation</option><option value="other">Other</option></select></label>
            <label>Additional details<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={500} rows={4} /></label>
            <div><button className="button button-dark" type="submit" disabled={reporting}>{reporting ? 'Sending…' : 'Send report'} <Flag size={14} /></button><button className="button button-light" type="button" onClick={() => setReportOpen(false)} disabled={reporting}>Cancel</button></div>
          </form>
        </section>
      </div>}
      {success && <Notice type="success">{success}</Notice>}
      <Notice>{error}</Notice>
    </div>
  </article>;
}
