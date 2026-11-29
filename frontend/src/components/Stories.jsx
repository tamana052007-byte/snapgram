import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MoreHorizontal, Plus, Send, Trash2, X } from 'lucide-react';
import { api } from '../api.js';
import Avatar from './ui/Avatar.jsx';
import Notice from './ui/Notice.jsx';
import { getStoryFilter } from '../mediaFilters.js';
import StoryStickers from './StoryStickers.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Stories({ onCreate }) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [stories, setStories] = useState([]);
  const [active, setActive] = useState(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [currentStory, setCurrentStory] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [storyBusy, setStoryBusy] = useState(false);
  const [error, setError] = useState('');
  const [storyMenuOpen, setStoryMenuOpen] = useState(false);
  const [highlightDialog, setHighlightDialog] = useState(false);
  const [archiveStory, setArchiveStory] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [highlightLoading, setHighlightLoading] = useState(false);
  const [highlightSaving, setHighlightSaving] = useState(false);
  const [highlightError, setHighlightError] = useState('');
  const [highlightNotice, setHighlightNotice] = useState('');
  useEffect(() => { api('/stories').then(({ stories: result }) => setStories(result)).catch((err) => setError(err.message)); }, []);
  useEffect(() => {
    const storyId = searchParams.get('story');
    if (!storyId) return undefined;
    const group = stories.find((item) => item.stories.some((story) => String(story._id) === storyId));
    if (group) {
      setActive(group);
      setStoryIndex(group.stories.findIndex((story) => String(story._id) === storyId));
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete('story');
        return next;
      }, { replace: true });
      return undefined;
    }
    let activeRequest = true;
    api(`/stories/${encodeURIComponent(storyId)}`)
      .then(({ story }) => {
        if (!activeRequest) return;
        setActive({ author: story.author, stories: [story] });
        setStoryIndex(0);
        setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.delete('story');
          return next;
        }, { replace: true });
      })
      .catch((requestError) => {
        if (!activeRequest) return;
        setError(requestError.message);
        setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.delete('story');
          return next;
        }, { replace: true });
      });
    return () => { activeRequest = false; };
  }, [searchParams, setSearchParams, stories]);
  useEffect(() => {
    if (!active || storyMenuOpen || highlightDialog) return undefined;
    if (!currentStory || currentStory.mediaType === 'video') return undefined;
    const timer = window.setTimeout(() => {
      if (storyIndex + 1 < active.stories.length) setStoryIndex((index) => index + 1);
      else setActive(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [active, currentStory, storyIndex, storyMenuOpen, highlightDialog]);
  useEffect(() => {
    if (!active?.stories[storyIndex]) return undefined;
    let activeRequest = true;
    setCurrentStory(null);
    setReplyText('');
    setError('');
    api(`/stories/${active.stories[storyIndex]._id}`)
      .then(({ story }) => { if (activeRequest) setCurrentStory(story); })
      .catch((requestError) => { if (activeRequest) setError(requestError.message); });
    return () => { activeRequest = false; };
  }, [active, storyIndex]);
  useEffect(() => {
    setStoryMenuOpen(false);
    setHighlightDialog(false);
  }, [active, storyIndex]);

  const openHighlightDialog = async (story) => {
    setStoryMenuOpen(false);
    setHighlightDialog(true);
    setHighlightLoading(true);
    setHighlightError('');
    setHighlightNotice('');
    setArchiveStory(null);
    setHighlights([]);
    setHighlightTitle('');
    try {
      const [archiveData, highlightData] = await Promise.all([
        api('/stories/archive'),
        api(`/stories/highlights/${encodeURIComponent(user.username)}`)
      ]);
      const archivedStory = archiveData.stories.find((item) => String(item.storyId) === String(story._id));
      if (!archivedStory) throw new Error('This story is not available in your archive.');
      setArchiveStory(archivedStory);
      setHighlights(highlightData.highlights);
    } catch (requestError) {
      setHighlightError(requestError.message);
    } finally {
      setHighlightLoading(false);
    }
  };

  const addStoryToHighlight = async (highlight) => {
    if (!archiveStory) return;
    setHighlightSaving(true);
    setHighlightError('');
    setHighlightNotice('');
    try {
      const { highlight: updated, addedCount } = await api(`/stories/highlights/${highlight._id}/stories`, {
        method: 'POST',
        body: JSON.stringify({ archiveIds: [archiveStory._id] })
      });
      setHighlights((items) => items.map((item) => item._id === updated._id ? updated : item));
      setHighlightNotice(addedCount ? `Added to “${highlight.title}”.` : `This story is already in “${highlight.title}”.`);
    } catch (requestError) {
      setHighlightError(requestError.message);
    } finally {
      setHighlightSaving(false);
    }
  };

  const createHighlightFromStory = async (event) => {
    event.preventDefault();
    if (!archiveStory) return;
    setHighlightSaving(true);
    setHighlightError('');
    setHighlightNotice('');
    try {
      const { highlight } = await api('/stories/highlights', {
        method: 'POST',
        body: JSON.stringify({ title: highlightTitle, archiveIds: [archiveStory._id] })
      });
      setHighlights((items) => [highlight, ...items]);
      setHighlightTitle('');
      setHighlightNotice(`Created “${highlight.title}” and added this story.`);
    } catch (requestError) {
      setHighlightError(requestError.message);
    } finally {
      setHighlightSaving(false);
    }
  };

  const refreshCurrentStory = async () => {
    if (!active?.stories[storyIndex]) return;
    const { story } = await api(`/stories/${active.stories[storyIndex]._id}`);
    setCurrentStory(story);
  };

  const reactToCurrentStory = async (emoji) => {
    if (!currentStory || storyBusy) return;
    setStoryBusy(true);
    setError('');
    try {
      await api(`/stories/${currentStory._id}/react`, { method: 'POST', body: JSON.stringify({ emoji }) });
      await refreshCurrentStory();
    } catch (requestError) { setError(requestError.message); }
    finally { setStoryBusy(false); }
  };

  const replyToCurrentStory = async (event) => {
    event.preventDefault();
    if (!currentStory || !replyText.trim() || storyBusy) return;
    setStoryBusy(true);
    setError('');
    try {
      await api(`/stories/${currentStory._id}/reply`, { method: 'POST', body: JSON.stringify({ text: replyText }) });
      setReplyText('');
      await refreshCurrentStory();
    } catch (requestError) { setError(requestError.message); }
    finally { setStoryBusy(false); }
  };

  const voteOnStory = async (option) => {
    if (!currentStory || storyBusy) return;
    setStoryBusy(true);
    setError('');
    try {
      await api(`/stories/${currentStory._id}/poll/${option}`, { method: 'POST' });
      await refreshCurrentStory();
    } catch (requestError) { setError(requestError.message); }
    finally { setStoryBusy(false); }
  };

  const removeCurrentStory = async () => {
    if (!currentStory || !window.confirm('Delete this story?')) return;
    setStoryBusy(true);
    setError('');
    try {
      await api(`/stories/${currentStory._id}`, { method: 'DELETE' });
      setStories((items) => items.filter((story) => story._id !== currentStory._id));
      setActive(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setStoryBusy(false); }
  };

  const groups = stories.reduce((acc, story) => {
    const key = story.author._id;
    if (!acc[key]) acc[key] = { author: story.author, stories: [] };
    acc[key].stories.push(story);
    return acc;
  }, {});
  return <>
    <section className="stories-section">
      <div className="stories-header"><div><p className="eyebrow">MOMENTS, RIGHT NOW</p><h2>Stories <span className="live-dot" /></h2></div><button className="text-button" onClick={onCreate}>Your story <Plus size={14} /></button></div>
      {error && <Notice>{error}</Notice>}
      <div className="stories-list">
        <button className="story-person own-story" onClick={onCreate}><span className="story-avatar"><Avatar size="md" user={null} /><i><Plus size={13} /></i></span><span>Your story</span></button>
        {Object.values(groups).map((group) => <button key={group.author._id} className="story-person" onClick={() => { setStoryIndex(0); setActive(group); }}>
          <span className="story-avatar"><Avatar size="md" user={group.author} ring /></span><span>{group.author.username}</span>
        </button>)}
        {!stories.length && <span className="stories-hint">Fresh stories will show up here.</span>}
      </div>
    </section>
    {active && (() => {
      const story = active.stories[storyIndex];
      const displayedStory = currentStory;
      const isOwnStory = String(active.author._id) === String(user._id);
      return <>
        <div className="story-overlay" onClick={() => setActive(null)} role="presentation">
          <button className="story-close" onClick={() => setActive(null)} aria-label="Close story">×</button>
          <div className="story-viewer" onClick={(event) => event.stopPropagation()}>
            <div className={`story-progress ${displayedStory?.mediaType === 'video' ? 'video-story-progress' : ''}`} key={storyIndex}><span /></div>
            <div className="story-author"><Avatar size="xs" user={active.author} /> <b>{active.author.username}</b>{story.closeFriendsOnly && <span className="cf-label">CLOSE FRIENDS</span>}</div>
            {isOwnStory && <>
              <button type="button" className="story-menu-trigger" aria-label="Story options" aria-expanded={storyMenuOpen} onClick={() => setStoryMenuOpen((open) => !open)}><MoreHorizontal size={20} /></button>
              {storyMenuOpen && <div className="story-action-menu">
                <button type="button" disabled={story.closeFriendsOnly} onClick={() => openHighlightDialog(story)}><Plus size={14} /> Add to highlight</button>
                <button type="button" disabled={storyBusy} onClick={removeCurrentStory}><Trash2 size={14} /> Delete story</button>
                {story.closeFriendsOnly && <small>Close Friends stories can’t be added to highlights.</small>}
              </div>}
            </>}
            {!displayedStory
              ? <div className="story-loading"><span className="spinner spinner-light" /></div>
              : <>
                {displayedStory.mediaType === 'video'
                  ? <video className="story-media-video" src={displayedStory.imageUrl} autoPlay controls playsInline style={{ filter: getStoryFilter(displayedStory.filter) }} onEnded={() => storyIndex + 1 < active.stories.length ? setStoryIndex((index) => index + 1) : setActive(null)} />
                  : <img src={displayedStory.imageUrl} alt="Shared story" style={{ filter: getStoryFilter(displayedStory.filter) }} />}
                <StoryStickers stickers={displayedStory.stickers} />
                {displayedStory.mentions?.length > 0 && <div className="story-mentions">{displayedStory.mentions.map((mention) => `@${mention.username}`).join(' ')}</div>}
                {displayedStory.musicUrl && <audio className="story-hidden-audio" key={displayedStory._id} src={displayedStory.musicUrl} autoPlay loop aria-label="Story soundtrack" />}
                {displayedStory.poll?.options?.length > 0 && <div className="story-poll">
                  <b>{displayedStory.poll.question}</b>
                  {displayedStory.poll.options.map((option, index) => <button key={`${option}-${index}`} type="button" disabled={storyBusy} className={displayedStory.poll.myVote === index ? 'selected' : ''} onClick={() => voteOnStory(index)}>{option}<small>{displayedStory.poll.voteCounts[index] || 0}</small></button>)}
                </div>}
                {displayedStory.question && <div className="story-question-prompt"><b>{displayedStory.question}</b><small>Reply with your answer</small></div>}
                {!isOwnStory && <div className="story-interactions">
                  <div className="story-reaction-buttons">{['❤️', '😂', '👏', '😮'].map((emoji) => <button key={emoji} type="button" disabled={storyBusy} onClick={() => reactToCurrentStory(emoji)} aria-label={`React ${emoji}`}>{emoji}</button>)}</div>
                  {displayedStory.allowReplies && <form onSubmit={replyToCurrentStory}><input value={replyText} onChange={(event) => setReplyText(event.target.value)} maxLength={500} placeholder={displayedStory.question ? 'Answer this question…' : 'Reply to story…'} /><button type="submit" disabled={storyBusy || !replyText.trim()} aria-label="Send reply"><Send size={15} /></button></form>}
                </div>}
                {isOwnStory && <div className="story-owner-details">
                  <b>{displayedStory.viewCount || 0} views</b>
                  {!!displayedStory.viewers?.length && <small>Seen by {displayedStory.viewers.map(({ user: viewer }) => viewer.username).join(', ')}</small>}
                  {!!displayedStory.reactions?.length && <small>Reactions: {displayedStory.reactions.map(({ user: reactor, emoji }) => `${reactor.username} ${emoji}`).join(' · ')}</small>}
                  {!!displayedStory.questionReplies?.length && <small>Replies: {displayedStory.questionReplies.map(({ user: replier, text }) => `${replier.username}: ${text}`).join(' · ')}</small>}
                </div>}
              </>}
            {error && <div className="story-inline-error" role="alert">{error}</div>}
            {displayedStory?.mediaType !== 'video' && <>
              <button className="story-touch-zone story-prev" aria-label="Previous story" onClick={() => setStoryIndex((index) => Math.max(0, index - 1))} />
              <button className="story-touch-zone story-next" aria-label="Next story" onClick={() => storyIndex + 1 < active.stories.length ? setStoryIndex((index) => index + 1) : setActive(null)} />
            </>}
          </div>
        </div>
        {highlightDialog && <div className="modal-backdrop story-highlight-backdrop" onClick={() => setHighlightDialog(false)}>
          <section className="modal-card story-highlight-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><h2>Add to highlight</h2><button className="icon-button" type="button" onClick={() => setHighlightDialog(false)} aria-label="Close"><X size={18} /></button></div>
            {highlightLoading
              ? <div className="loading-inline"><span className="spinner" /> Finding your highlights…</div>
              : <>
                <p className="highlight-private-note">Choose an existing highlight or create a new one for this story.</p>
                {highlightError && <Notice>{highlightError}</Notice>}
                {highlightNotice && <Notice type="success">{highlightNotice}</Notice>}
                {highlights.length > 0 && <div className="story-highlight-list">{highlights.map((highlight) => {
                  const alreadyAdded = highlight.stories.some((item) => String(item.archiveId) === String(archiveStory?._id));
                  return <button type="button" key={highlight._id} disabled={highlightSaving || alreadyAdded} onClick={() => addStoryToHighlight(highlight)}>
                    <span>{highlight.title}</span><small>{alreadyAdded ? 'Already added' : 'Add story'}</small>
                  </button>;
                })}</div>}
                <form className="form-stack story-highlight-form" onSubmit={createHighlightFromStory}>
                  <label>New highlight<input value={highlightTitle} onChange={(event) => setHighlightTitle(event.target.value)} maxLength={30} placeholder="Travel, Friends, Summer…" required /></label>
                  <button className="button button-dark" type="submit" disabled={highlightSaving || !archiveStory}>{highlightSaving ? 'Saving…' : 'Create highlight'} <Plus size={14} /></button>
                </form>
              </>}
          </section>
        </div>}
      </>;
    })()}
  </>;
}
