import mongoose from 'mongoose';
import { supportedMediaFilters } from '../utils/contentValidation.js';

const storyStickerSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 50 },
  x: { type: Number, min: 0, max: 100, required: true },
  y: { type: Number, min: 0, max: 100, required: true },
  privateOnly: { type: Boolean, default: false }
}, { _id: false });

const storyArchiveSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  storyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true, unique: true },
  imageUrl: { type: String, required: true, trim: true },
  mediaType: { type: String, enum: ['photo', 'video'], default: 'photo' },
  caption: { type: String, maxlength: 200, default: '' },
  closeFriendsOnly: { type: Boolean, default: false },
  hiddenFrom: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  filter: { type: String, enum: supportedMediaFilters, default: 'natural' },
  tags: { type: [String], default: [] },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  musicUrl: { type: String, trim: true, default: '' },
  musicTitle: { type: String, maxlength: 100, default: '' },
  musicLyrics: { type: String, maxlength: 1200, default: '' },
  stickers: { type: [storyStickerSchema], default: [], validate: (stickers) => stickers.length <= 8 },
  storyCreatedAt: { type: Date, required: true }
}, { timestamps: true });

storyArchiveSchema.index({ author: 1, storyCreatedAt: -1 });
export default mongoose.model('StoryArchive', storyArchiveSchema);
