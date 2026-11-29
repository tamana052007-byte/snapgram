import mongoose from 'mongoose';

const musicTrackSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  audioUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  musicLyrics: { type: String, maxlength: 1200, default: '' }
}, { timestamps: true });

musicTrackSchema.index({ owner: 1, audioUrl: 1 }, { unique: true });
musicTrackSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('MusicTrack', musicTrackSchema);
