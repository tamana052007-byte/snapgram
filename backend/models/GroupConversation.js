import mongoose from 'mongoose';

const groupConversationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }]
}, { timestamps: true });

groupConversationSchema.index({ members: 1, updatedAt: -1 });

export default mongoose.model('GroupConversation', groupConversationSchema);
