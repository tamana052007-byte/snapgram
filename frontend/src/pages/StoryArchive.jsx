import { useEffect, useState } from 'react';
import { Archive as ArchiveIcon, ArrowLeft, Check, Edit3, Music2, Plus, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Notice from '../components/ui/Notice.jsx';
import { getMediaFilter } from '../mediaFilters.js';
import StoryStickers from '../components/StoryStickers.jsx';
import MusicLyrics from '../components/MusicLyrics.jsx';

export default function StoryArchive() {
  const { user } = useAuth();
  const [stories, setStories] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectedHighlightId, setSelectedHighlightId] = useState('');
  const [title, setTitle] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [editingHighlight, setEditingHighlight] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCoverImageUrl, setEditCoverImageUrl] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => Promise.all([
    api('/stories/archive'),
    api(`/stories/highlights/${encodeURIComponent(user.username)}`)
  ])
    .then(([archiveData, highlightData]) => {
      setStories(archiveData.stories);
      setHighlights(highlightData.highlights);
      setSelectedHighlightId(highlightData.highlights[0]?._id || '');
    })
    .catch((err) => setError(err.message))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const toggleSelection = (story) => {
    if (story.closeFriendsOnly) return;
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(story._id)) next.delete(story._id);
      else next.add(story._id);
      return next;
    });
  };

  const createHighlight = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const { highlight } = await api('/stories/highlights', {
        method: 'POST',
        body: JSON.stringify({ title, coverImageUrl, archiveIds: [...selectedIds] })
      });
      setHighlights((items) => [highlight, ...items]);
      setSelectedHighlightId(highlight._id);
      setSuccess('Your highlight is ready on your profile.');
      setSelectedIds(new Set());
      setShowCreate(false);
      setTitle('');
      setCoverImageUrl('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const addToHighlight = async () => {
    if (!selectedHighlightId || !selectedIds.size) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const { highlight, addedCount } = await api(`/stories/highlights/${selectedHighlightId}/stories`, {
        method: 'POST',
        body: JSON.stringify({ archiveIds: [...selectedIds] })
      });
      setHighlights((items) => items.map((item) => item._id === highlight._id ? highlight : item));
      setSuccess(addedCount ? `Added ${addedCount} ${addedCount === 1 ? 'story' : 'stories'} to your highlight.` : 'Those stories are already in that highlight.');
      setSelectedIds(new Set());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeStory = async (story) => {
    if (!window.confirm('Remove this story from your archive?')) return;
    setError('');
    try {
      await api(`/stories/archive/${story._id}`, { method: 'DELETE' });
      setStories((items) => items.filter((item) => item._id !== story._id));
      setSelectedIds((items) => {
        const next = new Set(items);
        next.delete(story._id);
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const saveHighlight = async (event) => {
    event.preventDefault();
    if (!editingHighlight) return;
    setError('');
    setBusy(true);
    try {
      const { highlight } = await api(`/stories/highlights/${editingHighlight._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editTitle, coverImageUrl: editCoverImageUrl })
      });
      setHighlights((items) => items.map((item) => item._id === highlight._id ? highlight : item));
      setEditingHighlight(null);
      setSuccess('Highlight updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeHighlightStory = async (highlight, story) => {
    setError('');
    try {
      const { highlight: updated } = await api(`/stories/highlights/${highlight._id}/stories/${story.archiveId}`, { method: 'DELETE' });
      setHighlights((items) => items.map((item) => item._id === updated._id ? updated : item));
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteHighlight = async (highlight) => {
    if (!window.confirm(`Delete the “${highlight.title}” highlight?`)) return;
    setError('');
    try {
      await api(`/stories/highlights/${highlight._id}`, { method: 'DELETE' });
      setHighlights((items) => items.filter((item) => item._id !== highlight._id));
      setSelectedHighlightId((selected) => selected === highlight._id ? (highlights.find((item) => item._id !== highlight._id)?._id || '') : selected);
      setSuccess('Highlight deleted.');
    } catch (err) {
      setError(err.message);
    }
  };

  return <div className="story-archive-page">
    <header className="page-heading">
      <div><p className="eyebrow">YOUR STORY COLLECTION</p><h1>Story <em>archive.</em></h1><p>Stories are saved here after you share them, even when their 24 hours are up.</p></div>
      <span className="heading-icon"><ArchiveIcon size={22} /></span>
    </header>
    <div className="archive-actions">
      <Link to={`/profile/${user.username}`} className="back-link"><ArrowLeft size={15} /> Back to profile</Link>
      <div className="archive-highlight-actions">
        {highlights.length > 0 && <div className="archive-existing-highlight"><label htmlFor="archive-highlight-target">Add to</label><select id="archive-highlight-target" value={selectedHighlightId} onChange={(event) => setSelectedHighlightId(event.target.value)}>{highlights.map((highlight) => <option key={highlight._id} value={highlight._id}>{highlight.title}</option>)}</select><button className="button button-light" type="button" disabled={!selectedIds.size || busy} onClick={addToHighlight}>Add stories</button></div>}
        <button className="button button-dark" type="button" disabled={!selectedIds.size || busy} onClick={() => setShowCreate(true)}><Plus size={15} /> Create highlight{selectedIds.size ? ` · ${selectedIds.size}` : ''}</button>
      </div>
    </div>
    {error && <Notice>{error}</Notice>}
    {success && <Notice type="success">{success}</Notice>}
    {highlights.length > 0 && <section className="archive-highlight-manager">
      <h2>Your highlights</h2>
      {highlights.map((highlight) => <article className="archive-highlight-card" key={highlight._id}>
        <div className="archive-highlight-heading"><b>{highlight.title}</b><div>
          <button type="button" className="icon-button" onClick={() => { setEditingHighlight(highlight); setEditTitle(highlight.title); setEditCoverImageUrl(highlight.coverImageUrl || ''); }} aria-label={`Edit ${highlight.title}`}><Edit3 size={15} /></button>
          <button type="button" className="icon-button" onClick={() => deleteHighlight(highlight)} aria-label={`Delete ${highlight.title}`}><Trash2 size={15} /></button>
        </div></div>
        <div className="archive-highlight-stories">{highlight.stories.map((story) => <div key={story.archiveId} className="archive-highlight-story">
          {story.mediaType === 'video' ? <video src={story.imageUrl} muted playsInline /> : <img src={story.imageUrl} alt={story.caption || 'Highlight story'} />}
          <button type="button" onClick={() => removeHighlightStory(highlight, story)} aria-label="Remove story from highlight"><X size={13} /></button>
        </div>)}
          {!highlight.stories.length && <small>No stories yet. Select an archived story below and add it to this highlight.</small>}
        </div>
      </article>)}
    </section>}
    {loading
      ? <div className="loading-inline"><span className="spinner" /> Finding your saved stories...</div>
      : stories.length
      ? <div className="archive-grid">{stories.map((story) => {
        const selected = selectedIds.has(story._id);
        return <article className={`archive-story-card ${selected ? 'selected' : ''}`} key={story._id}>
          <button type="button" className="archive-story-select" onClick={() => toggleSelection(story)} disabled={story.closeFriendsOnly} aria-pressed={selected} aria-label={selected ? 'Remove from highlight selection' : 'Select for highlight'}>
            {story.closeFriendsOnly ? 'Close Friends only' : selected ? <><Check size={14} /> Selected</> : 'Select for highlight'}
          </button>
          <div className="archive-story-media">
            {story.mediaType === 'video'
              ? <video src={story.imageUrl} muted playsInline controls style={{ filter: getMediaFilter(story.filter) }} />
              : <img src={story.imageUrl} alt={story.caption || 'Archived story'} style={{ filter: getMediaFilter(story.filter) }} />}
            <StoryStickers stickers={story.stickers} />
          </div>
          <div className="archive-story-copy">
            <time>{new Date(story.storyCreatedAt).toLocaleDateString()}</time>
            {story.caption && <p>{story.caption}</p>}
            {!!story.tags?.length && <small>{story.tags.map((tag) => `#${tag}`).join(' ')}</small>}
            {story.musicUrl && <div className="archive-music"><Music2 size={13} /><span>{story.musicTitle || 'Story audio'}</span><audio controls src={story.musicUrl} /></div>}
            <MusicLyrics lyrics={story.musicLyrics} className="archive-lyrics" />
          </div>
          <button className="archive-story-delete" type="button" onClick={() => removeStory(story)} aria-label="Remove archived story"><Trash2 size={15} /></button>
        </article>;
      })}</div>
      : <EmptyState title="Your archive is waiting" message="Stories you share will be kept here privately after they disappear from the story bar." action={<Link className="button button-dark" to="/create?story=1">Share a story <Plus size={14} /></Link>} />}
    {showCreate && <div className="modal-backdrop" onClick={() => setShowCreate(false)}><section className="modal-card highlight-create-modal" onClick={(event) => event.stopPropagation()}>
      <div className="modal-header"><h2>New highlight</h2><button className="icon-button" type="button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={19} /></button></div>
      <p className="highlight-private-note">Only stories you shared publicly can be added to profile highlights. Close Friends stories stay private in your archive.</p>
      <form className="form-stack modal-form" onSubmit={createHighlight}>
        <label>Highlight name<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={30} placeholder="Summer, Travel, Friends..." required /></label>
        <label>Custom cover image URL<input type="url" value={coverImageUrl} onChange={(event) => setCoverImageUrl(event.target.value)} placeholder="https://..." /></label>
        <button className="button button-dark" type="submit" disabled={busy || !selectedIds.size}>{busy ? 'Creating...' : 'Add to profile'} <Check size={15} /></button>
      </form>
    </section></div>}
    {editingHighlight && <div className="modal-backdrop" onClick={() => setEditingHighlight(null)}><section className="modal-card highlight-create-modal" onClick={(event) => event.stopPropagation()}>
      <div className="modal-header"><h2>Edit highlight</h2><button className="icon-button" type="button" onClick={() => setEditingHighlight(null)} aria-label="Close"><X size={19} /></button></div>
      <form className="form-stack modal-form" onSubmit={saveHighlight}>
        <label>Highlight name<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={30} required /></label>
        <label>Custom cover image URL<input type="url" value={editCoverImageUrl} onChange={(event) => setEditCoverImageUrl(event.target.value)} placeholder="Leave blank to use the first story" /></label>
        <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save highlight'} <Check size={15} /></button>
      </form>
    </section></div>}
  </div>;
}
