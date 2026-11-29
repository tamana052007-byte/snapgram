import User from '../models/User.js';
import Follow from '../models/Follow.js';
import FollowRequest from '../models/FollowRequest.js';
import mongoose from 'mongoose';
import { createNotification } from '../utils/createNotification.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const toggleFollow = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.userId)) return res.status(400).json({ message: 'User ID is invalid' });
  const target = await User.findById(req.params.userId);
  if (!target || target.accountStatus !== 'active') return res.status(404).json({ message: 'User not found' });
  if (target._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot follow yourself' });
  const query = { follower: req.user._id, following: target._id };
  const existing = await Follow.findOne(query);
  if (existing) {
    await existing.deleteOne();
    return res.json({ following: false });
  }
  const pending = await FollowRequest.findOne(query);
  if (pending) {
    await pending.deleteOne();
    return res.json({ following: false, requested: false });
  }
  if (target.isPrivate) {
    await FollowRequest.create(query);
    await createNotification({ recipient: target._id, actor: req.user._id, type: 'follow_request' });
    return res.status(201).json({ following: false, requested: true });
  }
  await Follow.create(query);
  await createNotification({ recipient: target._id, actor: req.user._id, type: 'follow' });
  res.status(201).json({ following: true });
});

export const getFollowRequests = asyncHandler(async (req, res) => {
  const requests = await FollowRequest.find({ following: req.user._id })
    .populate('follower', 'username name avatar')
    .sort({ createdAt: -1 });
  res.json({ users: requests.map((request) => request.follower) });
});

export const respondToFollowRequest = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.userId)) return res.status(400).json({ message: 'User ID is invalid' });
  const request = await FollowRequest.findOne({
    following: req.user._id,
    follower: req.params.userId
  });
  if (!request) return res.status(404).json({ message: 'Follow request not found' });
  if (req.params.decision === 'approve') {
    await Follow.create({ follower: request.follower, following: req.user._id });
    await createNotification({ recipient: request.follower, actor: req.user._id, type: 'follow' });
  }
  await request.deleteOne();
  res.json({ approved: req.params.decision === 'approve' });
});

const toggleAccountList = async (req, res, field) => {
  const target = await User.findById(req.params.userId).select('_id');
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot add yourself to this list' });
  const me = await User.findById(req.user._id);
  const exists = me[field].some((id) => id.equals(target._id));
  me[field] = exists
    ? me[field].filter((id) => !id.equals(target._id))
    : [...me[field], target._id];
  await me.save();
  res.json({ [field]: !exists });
};

export const getAccountList = asyncHandler(async (req, res) => {
  const fields = {
    blocked: 'blockedUsers',
    restricted: 'restrictedUsers',
    muted: 'mutedUsers',
    favorites: 'favoriteUsers'
  };
  const field = fields[req.params.kind];
  if (!field) return res.status(400).json({ message: 'Choose a valid account list' });
  const user = await User.findById(req.user._id)
    .select(field === 'blockedUsers' ? `+${field}` : field)
    .populate(field, 'username name avatar');
  res.json({ users: user[field] });
});

export const toggleRestricted = asyncHandler(async (req, res) => toggleAccountList(req, res, 'restrictedUsers'));
export const toggleMuted = asyncHandler(async (req, res) => toggleAccountList(req, res, 'mutedUsers'));
export const toggleFavorite = asyncHandler(async (req, res) => toggleAccountList(req, res, 'favoriteUsers'));
export const toggleHiddenStory = asyncHandler(async (req, res) => toggleAccountList(req, res, 'hiddenStoryFrom'));
