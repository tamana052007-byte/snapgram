import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 30, match: /^[a-z0-9._]+$/ },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: {
    type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  password: { type: String, required: true, select: false },
  bio: { type: String, maxlength: 160, default: '' },
  avatar: { type: String, default: '' },
  website: { type: String, maxlength: 2048, default: '' },
  isPrivate: { type: Boolean, default: false },
  showActivityStatus: { type: Boolean, default: true },
  allowMessageRequests: { type: Boolean, default: true },
  allowTagging: { type: Boolean, default: true },
  allowMentions: { type: Boolean, default: true },
  allowSharing: { type: Boolean, default: true },
  hideLikeCounts: { type: Boolean, default: false },
  hideViewCounts: { type: Boolean, default: false },
  commentsEnabled: { type: Boolean, default: true },
  notificationPreferences: {
    likes: { type: Boolean, default: true },
    comments: { type: Boolean, default: true },
    follows: { type: Boolean, default: true },
    mentions: { type: Boolean, default: true },
    stories: { type: Boolean, default: true },
    messages: { type: Boolean, default: true }
  },
  theme: { type: String, enum: ['light', 'dark'], default: 'light' },
  restrictedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  mutedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  favoriteUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  hiddenStoryFrom: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  sensitiveContentFilter: { type: String, enum: ['standard', 'less', 'more'], default: 'standard' },
  accountStatus: { type: String, enum: ['active', 'deactivated', 'deleted'], default: 'active' },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  closeFriends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  blockedUsers: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [], select: false },
  refreshTokenHash: { type: String, select: false },
  sessionVersion: { type: Number, default: 0, select: false },
  passwordResetTokenHash: { type: String, select: false, index: true },
  passwordResetExpiresAt: { type: Date, select: false },
  passwordResetRequestedAt: { type: Date, select: false }
}, { timestamps: true });

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.refreshTokenHash;
    delete ret.sessionVersion;
    delete ret.closeFriends;
    delete ret.blockedUsers;
    return ret;
  }
});

export default mongoose.model('User', userSchema);
