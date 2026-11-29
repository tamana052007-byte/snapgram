import mongoose from 'mongoose';
import MusicTrack from '../models/MusicTrack.js';
import { demoMusic } from '../config/demoMusic.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseMusicLyrics, validateMusic } from '../utils/contentValidation.js';

const publicOrigin = (req) => (process.env.MEDIA_PUBLIC_ORIGIN || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const presentSavedTrack = (track) => ({
  _id: String(track._id),
  title: track.title,
  audioUrl: track.audioUrl,
  musicLyrics: track.musicLyrics || '',
  creator: 'You',
  saved: true
});

export const listMusic = asyncHandler(async (req, res) => {
  const origin = publicOrigin(req);
  const savedTracks = await MusicTrack.find({ owner: req.user._id }).sort({ createdAt: -1 });
  const tracks = [
    ...demoMusic.map(({ id, title, filename, creator, mood, lyrics }) => ({
      _id: id,
      title,
      mood,
      musicLyrics: lyrics,
      creator,
      audioUrl: `${origin}/audio/${filename}`,
      demo: true
    })),
    ...savedTracks.map(presentSavedTrack)
  ];
  res.json({ tracks });
});

export const saveMusic = asyncHandler(async (req, res) => {
  const { title, audioUrl } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
    return res.status(400).json({ message: 'Track title must be between 1 and 100 characters' });
  }
  const musicError = validateMusic(audioUrl, title.trim());
  if (musicError || !audioUrl) {
    return res.status(400).json({ message: musicError || 'A valid HTTP or HTTPS audio URL is required' });
  }
  if (audioUrl.length > 2048) return res.status(400).json({ message: 'Audio URL must be 2048 characters or fewer' });
  const { lyrics: musicLyrics, error: lyricsError } = parseMusicLyrics(req.body.musicLyrics);
  if (lyricsError) return res.status(400).json({ message: lyricsError });

  const track = await MusicTrack.findOneAndUpdate(
    { owner: req.user._id, audioUrl: audioUrl.trim() },
    { $set: { title: title.trim(), musicLyrics } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.status(201).json({ track: presentSavedTrack(track) });
});

export const deleteMusic = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.trackId)) {
    return res.status(404).json({ message: 'Saved track not found' });
  }
  const track = await MusicTrack.findOneAndDelete({ _id: req.params.trackId, owner: req.user._id });
  if (!track) return res.status(404).json({ message: 'Saved track not found' });
  res.json({ message: 'Track removed from your library' });
});
