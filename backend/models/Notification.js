import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['follow', 'follow_request', 'like', 'comment', 'comment_like', 'repost', 'mention', 'story_reaction', 'story_reply', 'story_vote', 'message', 'message_request'],
    required: true
  },
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  comment: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null },
  story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', default: null },
  message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupConversation', default: null },
  targetUrl: { type: String, maxlength: 500, default: '' },
  read: { type: Boolean, default: false, index: true }
}, { timestamps: true });

notificationSchema.index({ recipient: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
