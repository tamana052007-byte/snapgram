import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Clapperboard, EyeOff, ImagePlus, LockKeyhole, MessageCircle, Music2, RotateCw, Sparkles, Type, Upload, X } from 'lucide-react';
import { api } from '../api.js';
import Notice from '../components/ui/Notice.jsx';
import StoryStickers from '../components/StoryStickers.jsx';
import MusicLyrics from '../components/MusicLyrics.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getMediaFilter, getPhotoEditStyle, mediaFilters } from '../mediaFilters.js';
import { analyzeImage } from '../imageInsights.js';

const uploadMedia = async (selectedFile) => {
  const formData = new FormData();
  formData.append('file', selectedFile);
  return (await api('/media', { method: 'POST', body: formData })).url;
};
const stickerOptions = ['✨', '🤍', '🌿', '☀️', '🌙', '🌸', '📍', '🎧', '📸', '🫶', '⭐', '🍀', '#weekend'];
const stickerPositions = [
  [50, 45], [34, 60], [66, 60], [38, 76], [62, 76], [50, 86], [26, 48], [74, 48]
];

export default function Create() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [kind, setKind] = useState(params.get('story') ? 'story' : 'post');
  const [storyMediaType, setStoryMediaType] = useState('photo');
  const [imageUrl, setImageUrl] = useState('');
  const [reelCoverUrl, setReelCoverUrl] = useState('');
  const [reelCoverFile, setReelCoverFile] = useState(null);
  const [reelCoverPreview, setReelCoverPreview] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [postFiles, setPostFiles] = useState([]);
  const [postFilePreviews, setPostFilePreviews] = useState([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [musicFile, setMusicFile] = useState(null);
  const [musicPreview, setMusicPreview] = useState('');
  const [musicUrl, setMusicUrl] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [musicLyrics, setMusicLyrics] = useState('');
  const [musicTracks, setMusicTracks] = useState([]);
  const [selectedMusicTrackId, setSelectedMusicTrackId] = useState('');
  const [savingMusic, setSavingMusic] = useState(false);
  const [imageInsight, setImageInsight] = useState(null);
  const [imageInsightError, setImageInsightError] = useState('');
  const [imageAnalyzing, setImageAnalyzing] = useState(false);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState('');
  const [location, setLocation] = useState('');
  const [altText, setAltText] = useState('');
  const [taggedUsers, setTaggedUsers] = useState('');
  const [draft, setDraft] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [stickers, setStickers] = useState([]);
  const [storyMentions, setStoryMentions] = useState('');
  const [storyQuestion, setStoryQuestion] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('Yes,No');
  const [allowStoryReplies, setAllowStoryReplies] = useState(true);
  const [customSticker, setCustomSticker] = useState('');
  const [textStickerOpen, setTextStickerOpen] = useState(false);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [hideLikeCounts, setHideLikeCounts] = useState(false);
  const [hideViewCounts, setHideViewCounts] = useState(false);
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [filter, setFilter] = useState('natural');
  const [photoAdjustments, setPhotoAdjustments] = useState({
    brightness: 100, contrast: 100, saturation: 100, rotation: 0, fitMode: 'cover'
  });
  const [remixSource, setRemixSource] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const previewRef = useRef(null);
  const remixSourceId = params.get('remix');

  useEffect(() => {
    api('/music')
      .then(({ tracks }) => setMusicTracks(tracks))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!file) {
      setFilePreview('');
      return undefined;
    }
    const preview = URL.createObjectURL(file);
    setFilePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);

  useEffect(() => {
    if (!reelCoverFile) {
      setReelCoverPreview('');
      return undefined;
    }
    const preview = URL.createObjectURL(reelCoverFile);
    setReelCoverPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [reelCoverFile]);

  useEffect(() => {
    const previews = postFiles.map((selectedFile) => URL.createObjectURL(selectedFile));
    setPostFilePreviews(previews);
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview));
  }, [postFiles]);

  useEffect(() => {
    if (!musicFile) {
      setMusicPreview('');
      return undefined;
    }
    const preview = URL.createObjectURL(musicFile);
    setMusicPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [musicFile]);

  useEffect(() => {
    const source = kind === 'post' && postFiles[0]
      ? postFiles[0]
      : file?.type.startsWith('image/')
        ? file
      : !file && kind !== 'reel' && (kind !== 'story' || storyMediaType === 'photo') && /^https?:\/\//i.test(imageUrl)
        ? imageUrl
        : null;
    if (!source) {
      setImageInsight(null);
      setImageInsightError('');
      setImageAnalyzing(false);
      return undefined;
    }

    let active = true;
    setImageInsight(null);
    setImageInsightError('');
    setImageAnalyzing(true);
    const timer = window.setTimeout(() => {
      analyzeImage(source)
        .then((insight) => { if (active) setImageInsight(insight); })
        .catch((err) => { if (active) setImageInsightError(err.message); })
        .finally(() => { if (active) setImageAnalyzing(false); });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [file, imageUrl, kind, postFiles, storyMediaType]);

  useEffect(() => {
    if (!remixSourceId) return;
    setKind('reel');
    api(`/posts/${encodeURIComponent(remixSourceId)}`)
      .then(({ post }) => {
        if (post.mediaType !== 'reel') throw new Error('Only reels can be remixed.');
        setRemixSource(post);
      })
      .catch((err) => setError(err.message));
  }, [remixSourceId]);

  const selectFile = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selectedFiles.length) return;
    if (kind === 'post') {
      if (selectedFiles.length > 10) {
        setError('Choose no more than 10 photos for one post.');
        return;
      }
      if (selectedFiles.some((selected) => !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(selected.type))) {
        setError('Choose JPEG, PNG, GIF, or WebP photos.');
        return;
      }
      if (selectedFiles.some((selected) => selected.size > 20 * 1024 * 1024)) {
        setError('Each photo must be 20 MB or smaller.');
        return;
      }
      setError('');
      setImageUrl('');
      setFile(null);
      setPreviewIndex(0);
      setPostFiles(selectedFiles);
      return;
    }
    const [selected] = selectedFiles;
    const supportedTypes = isReel || isStory
      ? ['video/mp4', 'video/webm', 'video/quicktime']
      : ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const acceptedTypes = isStory ? [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/webm', 'video/quicktime'
    ] : supportedTypes;
    if (!acceptedTypes.includes(selected.type)) {
      setError(isReel
        ? 'Choose an MP4, WebM, or MOV video.'
        : isStory ? 'Choose a JPEG, PNG, GIF, WebP, MP4, WebM, or MOV story.'
          : 'Choose a JPEG, PNG, GIF, or WebP image.');
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setError('Choose a media file that is 20 MB or smaller.');
      return;
    }
    setError('');
    setImageUrl('');
    setFile(selected);
    if (isStory) setStoryMediaType(selected.type.startsWith('video/') ? 'video' : 'photo');
  };

  const selectMusic = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const supportedTypes = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg'];
    if (!supportedTypes.includes(selected.type)) {
      setError('Choose an MP3, M4A, WAV, or OGG audio file.');
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setError('Choose an audio file that is 20 MB or smaller.');
      return;
    }
    setError('');
    setMusicUrl('');
    setSelectedMusicTrackId('');
    setMusicTitle(selected.name.replace(/\.[^.]+$/, ''));
    setMusicLyrics('');
    setMusicFile(selected);
  };

  const selectReelCover = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(selected.type)) {
      setError('Choose a JPEG, PNG, GIF, or WebP reel cover.');
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setError('Choose a reel cover that is 20 MB or smaller.');
      return;
    }
    setError('');
    setReelCoverUrl('');
    setReelCoverFile(selected);
  };

  const selectLibraryTrack = (event) => {
    const trackId = event.target.value;
    const track = musicTracks.find((item) => String(item._id) === trackId);
    if (track) chooseMusicTrack(track);
    else {
      setSelectedMusicTrackId('');
      setMusicFile(null);
      setMusicUrl('');
      setMusicTitle('');
      setMusicLyrics('');
    }
    setError('');
  };

  const chooseMusicTrack = (track) => {
    setSelectedMusicTrackId(String(track._id));
    setMusicFile(null);
    setMusicUrl(track.audioUrl);
    setMusicTitle(track.title);
    setMusicLyrics(track.musicLyrics || '');
    setError('');
  };

  const saveMusicToLibrary = async () => {
    const selectedTrack = musicTracks.find((track) => String(track._id) === selectedMusicTrackId);
    if (!musicFile && !selectedTrack?.saved) {
      setError('Choose an audio file from your device before saving it.');
      return;
    }
    const title = musicTitle.trim() || musicFile?.name.replace(/\.[^.]+$/, '');
    if (!title) {
      setError('Add a title for this sound before saving it.');
      return;
    }
    setSavingMusic(true);
    setError('');
    try {
      const audioUrl = musicFile ? await uploadMedia(musicFile) : musicUrl;
      const { track } = await api('/music', {
        method: 'POST',
        body: JSON.stringify({ title, audioUrl, musicLyrics })
      });
      setMusicUrl(track.audioUrl);
      setMusicTitle(track.title);
      setMusicLyrics(track.musicLyrics || '');
      setMusicFile(null);
      setSelectedMusicTrackId(track._id);
      setMusicTracks((items) => [track, ...items.filter((item) => item._id !== track._id)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingMusic(false);
    }
  };

  const removeMusicFromLibrary = async () => {
    if (!selectedMusicTrackId || selectedMusicTrackId.startsWith('demo-')) return;
    try {
      await api(`/music/${encodeURIComponent(selectedMusicTrackId)}`, { method: 'DELETE' });
      setMusicTracks((items) => items.filter((item) => item._id !== selectedMusicTrackId));
      setSelectedMusicTrackId('');
      setMusicUrl('');
      setMusicTitle('');
      setMusicLyrics('');
    } catch (err) {
      setError(err.message);
    }
  };

  const changeKind = (nextKind) => {
    setKind(nextKind);
    setFile(null);
    setPostFiles([]);
    setPreviewIndex(0);
    setMusicFile(null);
    if (nextKind !== 'story') setStickers([]);
    setPhotoAdjustments({ brightness: 100, contrast: 100, saturation: 100, rotation: 0, fitMode: 'cover' });
    setError('');
  };

  const addSticker = (value, privateOnly = false) => {
    const text = value.trim();
    if (!text) return;
    if (stickers.length >= 8) {
      setError('Add no more than 8 stickers to one story.');
      return;
    }
    const [x, y] = stickerPositions[stickers.length];
    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${stickers.length}`;
    setStickers((items) => [...items, { id, text, x, y, privateOnly }]);
    setError('');
  };

  const addPrivateTextSticker = () => {
    if (!customSticker.trim() || stickers.length >= 8) return;
    addSticker(customSticker, true);
    setCustomSticker('');
    setTextStickerOpen(false);
  };

  const moveSticker = (id, clientX, clientY) => {
    const bounds = previewRef.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return;
    const x = Math.max(5, Math.min(95, ((clientX - bounds.left) / bounds.width) * 100));
    const y = Math.max(5, Math.min(95, ((clientY - bounds.top) / bounds.height) * 100));
    setStickers((items) => items.map((sticker) => sticker.id === id ? { ...sticker, x, y } : sticker));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!file && !postFiles.length && !imageUrl.trim()) {
      setError('Choose a file from your device or enter a media URL.');
      return;
    }
    setBusy(true);
    try {
      const uploadedPhotoUrls = kind === 'post' && postFiles.length
        ? await Promise.all(postFiles.map(uploadMedia))
        : [];
      const mediaUrl = file ? await uploadMedia(file) : imageUrl.trim();
      const coverImageUrl = reelCoverFile ? await uploadMedia(reelCoverFile) : reelCoverUrl.trim();
      const audioUrl = musicFile ? await uploadMedia(musicFile) : musicUrl.trim();
      const imageUrls = uploadedPhotoUrls.length ? uploadedPhotoUrls : [mediaUrl];
      const payload = kind === 'story'
        ? {
          imageUrl: mediaUrl,
          mediaType: storyMediaType,
          closeFriendsOnly,
          filter,
          mentions: storyMentions,
          allowReplies: allowStoryReplies,
          question: storyQuestion,
          ...(pollQuestion.trim() ? {
            poll: { question: pollQuestion, options: pollOptions.split(',').map((option) => option.trim()).filter(Boolean) }
          } : {}),
          musicUrl: audioUrl, musicTitle, musicLyrics,
          stickers: stickers.map(({ text, x, y }) => ({ text, x, y }))
        }
        : {
          imageUrl: imageUrls[0],
          imageUrls,
          caption,
          mediaType: kind === 'reel' ? 'reel' : 'photo',
          filter,
          ...(!isReel ? { photoAdjustments } : {}),
          tags,
          location,
          altText,
          taggedUsers,
          hideLikeCounts,
          hideViewCounts,
          commentsEnabled,
          draft,
          ...(scheduledAt ? { scheduledAt } : {}),
          ...(isReel ? { coverImageUrl } : {}),
          musicUrl: audioUrl,
          musicTitle,
          musicLyrics,
          ...(isReel && remixSourceId ? { remixOf: remixSourceId } : {})
        };
      await api(kind === 'story' ? '/stories' : '/posts', { method: 'POST', body: JSON.stringify(payload) });
      navigate(kind === 'story' ? '/' : kind === 'reel' ? '/reels' : draft ? '/posts/library' : `/profile/${user.username}`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const isStory = kind === 'story';
  const isReel = kind === 'reel';
  const previewUrl = postFilePreviews[previewIndex] || filePreview || imageUrl;
  const selectedMusicTrack = musicTracks.find((item) => String(item._id) === selectedMusicTrackId);
  const suggestedTracks = imageInsight
    ? musicTracks.filter((track) => track.demo && imageInsight.songMoods.includes(track.mood)).slice(0, 3)
    : [];
  return <div className="create-page">
    <header className="page-heading"><div><p className="eyebrow">MAKE A LITTLE SOMETHING</p><h1>{isReel ? <>Create a <em>reel.</em></> : isStory ? <>Share a <em>story.</em></> : <>Share a <em>moment.</em></>}</h1><p>It doesn’t need to be perfect. It just needs to be yours.</p><Link className="back-link" to="/posts/library">Manage drafts &amp; archived posts</Link></div><Link to="/" className="back-link"><ArrowLeft size={15} /> Back to your space</Link></header>
    <div className="create-card">
      <div className="create-tabs"><button type="button" className={kind === 'post' ? 'selected' : ''} onClick={() => changeKind('post')}><ImagePlus size={17} /> Photo post</button><button type="button" className={kind === 'reel' ? 'selected' : ''} onClick={() => changeKind('reel')}><Clapperboard size={16} /> Reel</button><button type="button" className={kind === 'story' ? 'selected' : ''} onClick={() => changeKind('story')}><Sparkles size={16} /> Story <span>24H</span></button></div>
      <form className="create-form" onSubmit={submit}>
        <div ref={previewRef} className={`image-preview ${previewUrl ? 'has-image' : ''} ${isReel || isStory && storyMediaType === 'video' ? 'video-preview' : ''}`}>{previewUrl ? isReel || isStory && storyMediaType === 'video' ? <video src={previewUrl} controls muted playsInline style={{ filter: getMediaFilter(filter) }} onError={() => setError('That video could not be loaded. Check the direct video URL and try again.')} /> : <img src={previewUrl} alt={`Photo ${previewIndex + 1} of ${postFiles.length || 1}`} style={isStory ? { filter: getMediaFilter(filter) } : getPhotoEditStyle(filter, photoAdjustments)} onError={() => setError('That image could not be loaded. Check the URL and try again.')} /> : <div><span className="preview-icon">{isReel ? <Clapperboard size={24} /> : <ImagePlus size={24} />}</span><b>{isReel ? 'Your reel goes here' : 'Your moment goes here'}</b><small>{isReel || isStory && storyMediaType === 'video' ? 'Choose a video or paste a direct URL' : 'Choose a photo or paste an image URL'}</small></div>}{isStory && previewUrl && <StoryStickers stickers={stickers} interactive onMove={moveSticker} onRemove={(id) => setStickers((items) => items.filter((sticker) => sticker.id !== id))} />}{postFiles.length > 1 && <div className="create-carousel-controls"><button type="button" aria-label="Previous photo" disabled={previewIndex === 0} onClick={() => setPreviewIndex((index) => index - 1)}><ChevronLeft size={18} /></button><span>{previewIndex + 1} / {postFiles.length}</span><button type="button" aria-label="Next photo" disabled={previewIndex >= postFiles.length - 1} onClick={() => setPreviewIndex((index) => index + 1)}><ChevronRight size={18} /></button></div>}</div>
        <div className="create-fields">
          {remixSource && isReel && <p className="remix-source-note">Remixing @{remixSource.author?.username}’s reel. Your new reel will link back to its source.</p>}
          <div className="media-source-options">
            <label className="gallery-pick-button"><Upload size={15} /> Choose {isReel ? 'video' : kind === 'post' ? 'photos' : 'media'} from device<input className="gallery-file-input" type="file" multiple={kind === 'post'} accept={isReel ? 'video/mp4,video/webm,video/quicktime' : isStory ? 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/gif,image/webp'} onChange={selectFile} /></label>
            {(file || postFiles.length > 0) && <button className="clear-gallery-file" type="button" onClick={() => { setFile(null); setPostFiles([]); setPreviewIndex(0); }}><X size={14} /> Remove</button>}
          </div>
          {file && <p className="selected-media-name">{file.name}</p>}
          {postFiles.length > 0 && <p className="selected-media-name">{postFiles.map((selected) => selected.name).join(' · ')}</p>}
          {isStory && <label>STORY MEDIA TYPE<select value={storyMediaType} disabled={Boolean(file)} onChange={(event) => setStoryMediaType(event.target.value)}><option value="photo">Photo</option><option value="video">Video</option></select></label>}
          <label>{isReel || isStory && storyMediaType === 'video' ? 'OR VIDEO URL' : 'OR IMAGE URL'}<input type="url" value={imageUrl} onChange={(event) => { setImageUrl(event.target.value); setFile(null); setPostFiles([]); setError(''); }} placeholder={isReel || isStory && storyMediaType === 'video' ? 'https://your-video.mp4' : 'https://your-photo.jpg'} required={!file && !postFiles.length} /></label>
          <p className="media-upload-hint">{isReel || isStory && storyMediaType === 'video' ? 'MP4, WebM, or MOV · up to 20 MB' : kind === 'post' ? 'JPEG, PNG, GIF, or WebP · up to 20 MB each, up to 10 photos' : 'JPEG, PNG, GIF, or WebP · up to 20 MB'}</p>
          {isReel && <section className="reel-cover-editor">
            <label>REEL COVER IMAGE<input type="url" value={reelCoverUrl} onChange={(event) => { setReelCoverUrl(event.target.value); setReelCoverFile(null); }} placeholder="https://your-cover.jpg" /></label>
            <div className="media-source-options">
              <label className="gallery-pick-button"><Upload size={15} /> Upload cover image<input className="gallery-file-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={selectReelCover} /></label>
              {reelCoverFile && <button className="clear-gallery-file" type="button" onClick={() => setReelCoverFile(null)}><X size={14} /> Remove cover</button>}
            </div>
            {(reelCoverPreview || reelCoverUrl) && <img className="reel-cover-preview" src={reelCoverPreview || reelCoverUrl} alt="Reel cover preview" onError={() => setError('That cover image could not be loaded.')} />}
          </section>}
          {!isStory && <label>CAPTION<textarea value={caption} onChange={(event) => setCaption(event.target.value)} placeholder={isReel ? 'Add a caption to your reel...' : 'Tell the story behind it...'} maxLength={2200} rows={4} /></label>}
          {!isStory && <label>HASHTAGS<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="#nature #weekend #friends" /></label>}
          {!isStory && <p className="hashtag-hint">Add up to 10 hashtags, separated by spaces or commas.</p>}
          {!isStory && <label>LOCATION<input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={120} placeholder="Add a place" /></label>}
          {!isStory && <label>TAG PEOPLE<input value={taggedUsers} onChange={(event) => setTaggedUsers(event.target.value)} placeholder="@maya @leo" /></label>}
          {!isStory && <label>ALT TEXT<textarea value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={1000} rows={2} placeholder="Describe this moment for people using screen readers" /></label>}
          {!isStory && <label className="create-option-check"><input type="checkbox" checked={draft} onChange={(event) => setDraft(event.target.checked)} /> Save as draft</label>}
          {!isStory && <fieldset className="post-privacy-options"><legend>POST PRIVACY</legend>
            <label><input type="checkbox" checked={commentsEnabled} onChange={(event) => setCommentsEnabled(event.target.checked)} /><MessageCircle size={14} /> Allow comments</label>
            <label><input type="checkbox" checked={hideLikeCounts} onChange={(event) => setHideLikeCounts(event.target.checked)} /><EyeOff size={14} /> Hide like counts</label>
            <label><input type="checkbox" checked={hideViewCounts} onChange={(event) => setHideViewCounts(event.target.checked)} /><EyeOff size={14} /> Hide view counts</label>
          </fieldset>}
          {!isStory && !draft && <label>SCHEDULE (OPTIONAL)<input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /></label>}
          {imageAnalyzing && <p className="image-insight-status"><Sparkles size={14} /> Smart image match is checking colors on this device…</p>}
          {imageInsightError && <p className="image-insight-error">{imageInsightError}</p>}
          {isStory && imageInsight && <section className="image-insight-panel">
            <div><Sparkles size={15} /><span><b>AI story filter picks</b><small>{imageInsight.label} · analyzed on this device</small></span></div>
            <div>{imageInsight.filterSuggestions.map((id) => {
              const suggestion = mediaFilters.find((item) => item.id === id);
              return suggestion && <button key={id} type="button" className={filter === id ? 'selected' : ''} onClick={() => setFilter(id)}>{suggestion.label}</button>;
            })}</div>
          </section>}
          {isStory && <section className="story-sticker-editor">
            <div className="sticker-editor-heading"><span>STICKERS <small>{stickers.length}/8</small></span><small>Drag them around on your preview.</small></div>
            <div className="sticker-options">{stickerOptions.map((item) => <button key={item} type="button" disabled={stickers.length >= 8} onClick={() => addSticker(item)}>{item}</button>)}</div>
            <button type="button" className="add-story-text-button" onClick={() => setTextStickerOpen((open) => !open)} aria-expanded={textStickerOpen}><Type size={14} /> Add text</button>
            {textStickerOpen && <div className="custom-sticker-form">
              <input aria-label="Text to preview on your story" value={customSticker} onChange={(event) => setCustomSticker(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addPrivateTextSticker(); } }} maxLength={50} placeholder="Write up to 50 characters" />
              <button type="button" disabled={!customSticker.trim() || stickers.length >= 8} onClick={addPrivateTextSticker}>Add text</button>
            </div>}
            {textStickerOpen && <small className="private-story-text-note">Text stickers are visible to everyone who can view this story.</small>}
          </section>}
          {isStory && <section className="story-sticker-editor">
            <label>MENTION PEOPLE<input value={storyMentions} onChange={(event) => setStoryMentions(event.target.value)} placeholder="@maya @leo" /></label>
            <small>Separate usernames with spaces or commas.</small>
            <label>QUESTION PROMPT<input value={storyQuestion} onChange={(event) => setStoryQuestion(event.target.value)} maxLength={80} placeholder="Ask your followers a question" /></label>
            <label>POLL QUESTION<input value={pollQuestion} onChange={(event) => setPollQuestion(event.target.value)} maxLength={80} placeholder="Add a poll question" /></label>
            {pollQuestion.trim() && <label>POLL OPTIONS<input value={pollOptions} onChange={(event) => setPollOptions(event.target.value)} placeholder="Yes,No" /><small>Enter 2–4 options separated by commas.</small></label>}
            <label className="create-option-check"><input type="checkbox" checked={allowStoryReplies} onChange={(event) => setAllowStoryReplies(event.target.checked)} /> Allow replies and reactions</label>
          </section>}
          <fieldset className="story-filter-picker"><legend>{isStory ? '20 HD STORY FILTERS' : isReel ? '20 HD REEL FILTERS' : '20 HD PHOTO FILTERS'}</legend><div>{mediaFilters.map((item) => <button key={item.id} type="button" className={filter === item.id ? 'selected' : ''} onClick={() => setFilter(item.id)}><span className="filter-swatch" style={{ filter: item.css }} />{item.label}</button>)}</div></fieldset>
          {!isStory && !isReel && <section className="photo-edit-panel">
            <div className="photo-edit-heading"><span>PHOTO ADJUSTMENTS</span><button type="button" className="photo-rotate-button" onClick={() => setPhotoAdjustments((value) => ({ ...value, rotation: (value.rotation + 90) % 360 }))}><RotateCw size={14} /> Rotate {photoAdjustments.rotation}°</button></div>
            {['brightness', 'contrast', 'saturation'].map((setting) => <label className="photo-adjustment-control" key={setting}><span>{setting[0].toUpperCase() + setting.slice(1)} <b>{photoAdjustments[setting]}%</b></span><input type="range" min={setting === 'saturation' ? 0 : 50} max={setting === 'saturation' ? 200 : 150} value={photoAdjustments[setting]} onChange={(event) => setPhotoAdjustments((value) => ({ ...value, [setting]: Number(event.target.value) }))} /></label>)}
            <div className="photo-fit-options"><span>Frame</span><button type="button" className={photoAdjustments.fitMode === 'cover' ? 'selected' : ''} onClick={() => setPhotoAdjustments((value) => ({ ...value, fitMode: 'cover' }))}>Fill frame</button><button type="button" className={photoAdjustments.fitMode === 'contain' ? 'selected' : ''} onClick={() => setPhotoAdjustments((value) => ({ ...value, fitMode: 'contain' }))}>Fit photo</button></div>
          </section>}
          <section className="create-music-panel">
            <label>CHOOSE A SOUND FROM YOUR LIBRARY<select value={selectedMusicTrackId} onChange={selectLibraryTrack}><option value="">Select a saved sound</option>{musicTracks.map((track) => <option key={track._id} value={track._id}>{track.title} · {track.creator || 'You'}</option>)}</select></label>
            {imageInsight && suggestedTracks.length > 0 && <div className="smart-song-suggestions"><span><Sparkles size={13} /> AI soundtrack picks · {imageInsight.label}</span><div>{suggestedTracks.map((track) => <button key={track._id} type="button" className={selectedMusicTrackId === track._id ? 'selected' : ''} onClick={() => chooseMusicTrack(track)}><Music2 size={12} />{track.title}</button>)}</div></div>}
            <label className="music-title-label"><Music2 size={15} /> MUSIC TITLE<input value={musicTitle} onChange={(event) => setMusicTitle(event.target.value)} placeholder="Track or sound name" maxLength={100} /></label>
            <div className="media-source-options">
              <label className="gallery-pick-button"><Music2 size={15} /> Add audio from device<input className="gallery-file-input" type="file" accept="audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/ogg" onChange={selectMusic} /></label>
              {(musicFile || musicUrl) && <button className="clear-gallery-file" type="button" onClick={() => { setMusicFile(null); setMusicUrl(''); setMusicTitle(''); setMusicLyrics(''); setSelectedMusicTrackId(''); }}><X size={14} /> Remove audio</button>}
            </div>
            {musicFile && <p className="selected-media-name">{musicFile.name}</p>}
            {(musicPreview || musicUrl) && <audio className="create-audio-preview" controls src={musicPreview || musicUrl} />}
            {selectedMusicTrack?.demo && <MusicLyrics lyrics={selectedMusicTrack.musicLyrics} summary="View original lyrics" />}
            {(musicFile || (selectedMusicTrack?.saved && !selectedMusicTrack.demo)) && <label className="music-lyrics-editor">ORIGINAL LYRICS<textarea value={musicLyrics} onChange={(event) => setMusicLyrics(event.target.value)} maxLength={1200} rows={4} placeholder="Add your own lyrics, one line at a time." /></label>}
            {selectedMusicTrack?.saved
              ? <div className="music-library-buttons"><button type="button" className="music-library-action" onClick={saveMusicToLibrary} disabled={savingMusic}>{savingMusic ? 'Saving…' : 'Save lyrics'}</button><button type="button" className="music-library-action remove-saved-sound" onClick={removeMusicFromLibrary}>Remove from my sounds</button></div>
              : musicFile && <button type="button" className="music-library-action" onClick={saveMusicToLibrary} disabled={savingMusic}>{savingMusic ? 'Saving sound…' : 'Save to my sounds'}</button>}
          </section>
          {isStory && <label className="privacy-option"><input type="checkbox" checked={closeFriendsOnly} onChange={(event) => setCloseFriendsOnly(event.target.checked)} /><span><LockKeyhole size={15} /><b>Close Friends only</b><small>Only people on your Close Friends list can see this story.</small></span></label>}
          {isStory && <p className="story-expiry"><Sparkles size={14} /> Stories disappear after 24 hours.</p>}
          <Notice>{error}</Notice><button className="button button-dark publish-button" disabled={busy || savingMusic}>{busy ? file ? 'Uploading and sharing...' : 'Sharing...' : isStory ? 'Share story' : isReel ? 'Publish reel' : draft ? 'Save draft' : 'Share with your people'} {busy ? <span className="spinner spinner-light" /> : <ArrowUpRight size={16} />}</button>
        </div>
      </form>
    </div>
    <p className="create-footnote"><Check size={14} /> Upload media from your device or paste a public HTTP or HTTPS URL.</p>
  </div>;
}
