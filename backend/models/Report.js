import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  reason: {
    type: String,
    enum: ['spam', 'harassment', 'inappropriate', 'impersonation', 'other'],
    required: true
  },
  details: { type: String, maxlength: 500, default: '' },
  status: { type: String, enum: ['open', 'reviewed', 'resolved'], default: 'open' }
}, { timestamps: true });

reportSchema.index({ status: 1, createdAt: -1 });
export default mongoose.model('SnapgramReport', reportSchema, 'snapgram_reports');
