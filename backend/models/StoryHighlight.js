import mongoose from 'mongoose';
import { supportedMediaFilters } from '../utils/contentValidation.js';

const highlightStorySchema = new mongoose.Schema({
  archiveId: { type: mongoose.Schema.Types.ObjectId, ref: 'StoryArchive', required: true },
  imageUrl: { type: String, required: true, trim: true },
  mediaType: { type: String, enum: ['photo', 'video'], default: 'photo' },
  caption: { type: String, maxlength: 200, default: '' },
  filter: { type: String, enum: supportedMediaFilters, default: 'natural' },
  tags: { type: [String], default: [] },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  hiddenFrom: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  musicUrl: { type: String, trim: true, default: '' },
  musicTitle: { type: String, maxlength: 100, default: '' },
  musicLyrics: { type: String, maxlength: 1200, default: '' },
  stickers: {
    type: [{
      text: { type: String, required: true, trim: true, maxlength: 50 },
      x: { type: Number, min: 0, max: 100, required: true },
      y: { type: Number, min: 0, max: 100, required: true },
      privateOnly: { type: Boolean, default: false }
    }],
    default: [],
    validate: (stickers) => stickers.length <= 8
  },
  storyCreatedAt: { type: Date, required: true }
}, { _id: false });

const storyHighlightSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 30 },
  stories: { type: [highlightStorySchema], default: [], validate: (stories) => stories.length <= 100 },
  coverImageUrl: { type: String, trim: true, default: '' }
}, { timestamps: true });

storyHighlightSchema.index({ author: 1, createdAt: -1 });
export default mongoose.model('StoryHighlight', storyHighlightSchema);
