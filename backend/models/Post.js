import mongoose from 'mongoose';
import { supportedMediaFilters } from '../utils/contentValidation.js';

const photoAdjustmentsSchema = new mongoose.Schema({
  brightness: { type: Number, min: 50, max: 150, default: 100 },
  contrast: { type: Number, min: 50, max: 150, default: 100 },
  saturation: { type: Number, min: 0, max: 200, default: 100 },
  rotation: { type: Number, enum: [0, 90, 180, 270], default: 0 },
  fitMode: { type: String, enum: ['cover', 'contain'], default: 'cover' }
}, { _id: false });

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  imageUrl: { type: String, required: true, trim: true },
  imageUrls: { type: [String], default: [] },
  mediaType: { type: String, enum: ['photo', 'reel'], default: 'photo' },
  coverImageUrl: { type: String, trim: true, default: '' },
  caption: { type: String, maxlength: 2200, default: '' },
  filter: { type: String, enum: supportedMediaFilters, default: 'natural' },
  photoAdjustments: { type: photoAdjustmentsSchema, default: () => ({}) },
  tags: { type: [String], default: [] },
  location: { type: String, maxlength: 120, trim: true, default: '' },
  altText: { type: String, maxlength: 1000, trim: true, default: '' },
  taggedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  hideLikeCounts: { type: Boolean, default: false },
  hideViewCounts: { type: Boolean, default: false },
  commentsEnabled: { type: Boolean, default: true },
  pinned: { type: Boolean, default: false },
  archived: { type: Boolean, default: false },
  scheduledAt: { type: Date, default: null },
  draft: { type: Boolean, default: false },
  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  views: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  musicUrl: { type: String, trim: true, default: '' },
  musicTitle: { type: String, maxlength: 100, default: '' },
  musicLyrics: { type: String, maxlength: 1200, default: '' },
  remixOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  savedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  reposts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  interestedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  notInterestedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isRemoved: { type: Boolean, default: false }
}, { timestamps: true });

postSchema.index({ createdAt: -1 });
postSchema.index({ reposts: 1, createdAt: -1 });
export default mongoose.model('Post', postSchema);
