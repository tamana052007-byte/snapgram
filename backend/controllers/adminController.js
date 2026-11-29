import User from '../models/User.js';
import Post from '../models/Post.js';
import Comment from '../models/Comment.js';
import Follow from '../models/Follow.js';
import Story from '../models/Story.js';
import StoryArchive from '../models/StoryArchive.js';
import StoryHighlight from '../models/StoryHighlight.js';
import Report from '../models/Report.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().select('username name email role createdAt').sort({ createdAt: -1 }).limit(200);
  res.json({ users });
});

export const removeUser = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.userId) return res.status(400).json({ message: 'You cannot remove your own admin account' });
  const user = await User.findById(req.params.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const postIds = await Post.find({ author: user._id }).distinct('_id');
  await Promise.all([
    user.deleteOne(),
    Post.deleteMany({ author: user._id }),
    Comment.deleteMany({ $or: [{ author: user._id }, { post: { $in: postIds } }] }),
    Follow.deleteMany({ $or: [{ follower: user._id }, { following: user._id }] }),
    Story.deleteMany({ author: user._id }),
    StoryArchive.deleteMany({ author: user._id }),
    StoryHighlight.deleteMany({ author: user._id }),
    Report.deleteMany({ $or: [{ reporter: user._id }, { reportedUser: user._id }] }),
    Post.updateMany({}, { $pull: { likes: user._id, savedBy: user._id, reposts: user._id, interestedBy: user._id, notInterestedBy: user._id } }),
    User.updateMany({}, { $pull: { closeFriends: user._id, blockedUsers: user._id } })
  ]);
  res.json({ message: 'User and associated content removed' });
});

export const listPosts = asyncHandler(async (_req, res) => {
  const posts = await Post.find().populate('author', 'username name avatar').sort({ createdAt: -1 }).limit(200);
  res.json({ posts });
});

export const moderatePost = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  post.isRemoved = true;
  await post.save();
  res.json({ message: 'Post removed from the community' });
});

export const listReports = asyncHandler(async (_req, res) => {
  const reports = await Report.find()
    .populate('reporter', 'username name')
    .populate('reportedUser', 'username name')
    .populate({ path: 'post', select: 'caption mediaType author', populate: { path: 'author', select: 'username' } })
    .sort({ createdAt: -1 })
    .limit(200);
  res.json({ reports });
});

export const updateReportStatus = asyncHandler(async (req, res) => {
  const { status } = req.body || {};
  if (!['open', 'reviewed', 'resolved'].includes(status)) {
    return res.status(400).json({ message: 'Choose a valid report status' });
  }
  const report = await Report.findByIdAndUpdate(
    req.params.reportId,
    { status },
    { new: true, runValidators: true }
  );
  if (!report) return res.status(404).json({ message: 'Report not found' });
  res.json({ report });
});
