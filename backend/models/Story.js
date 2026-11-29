import mongoose from 'mongoose';
import { supportedMediaFilters } from '../utils/contentValidation.js';

const storyStickerSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 50 },
  x: { type: Number, min: 0, max: 100, required: true },
  y: { type: Number, min: 0, max: 100, required: true },
  privateOnly: { type: Boolean, default: false }
}, { _id: false });

const storyViewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  viewedAt: { type: Date, default: Date.now }
}, { _id: false });

const storySchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  imageUrl: { type: String, required: true, trim: true },
  mediaType: { type: String, enum: ['photo', 'video'], default: 'photo' },
  caption: { type: String, maxlength: 200, default: '' },
  closeFriendsOnly: { type: Boolean, default: false },
  filter: { type: String, enum: supportedMediaFilters, default: 'natural' },
  tags: { type: [String], default: [] },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  musicUrl: { type: String, trim: true, default: '' },
  musicTitle: { type: String, maxlength: 100, default: '' },
  musicLyrics: { type: String, maxlength: 1200, default: '' },
  stickers: { type: [storyStickerSchema], default: [], validate: (stickers) => stickers.length <= 8 },
  hiddenFrom: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  allowReplies: { type: Boolean, default: true },
  poll: {
    question: { type: String, maxlength: 80, default: '' },
    options: { type: [String], default: [] },
    votes: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, option: { type: Number, min: 0 } }]
  },
  question: { type: String, maxlength: 80, default: '' },
  questionReplies: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, text: { type: String, maxlength: 500 } }],
  quiz: {
    question: { type: String, maxlength: 80, default: '' },
    options: { type: [String], default: [] },
    answer: { type: Number, min: 0, default: 0 },
    responses: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, option: { type: Number, min: 0 } }]
  },
  reactions: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, emoji: { type: String, maxlength: 16 } }],
  views: { type: [storyViewSchema], default: [] },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) }
}, { timestamps: true });

storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model('Story', storySchema);
