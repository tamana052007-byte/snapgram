import User from '../models/User.js';
import mongoose from 'mongoose';
import Post from '../models/Post.js';
import Follow from '../models/Follow.js';
import FollowRequest from '../models/FollowRequest.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' })
    .select('username name avatar bio website isPrivate');
  if (!user) return res.status(404).json({ message: 'User not found' });
  const isMe = req.user?._id.equals(user._id) || false;
  const isFollowing = Boolean(await Follow.exists({ follower: req.user._id, following: user._id }));
  const requested = Boolean(await FollowRequest.exists({ follower: req.user._id, following: user._id }));
  const [posts, followers, following] = await Promise.all([
    Post.countDocuments({
      isRemoved: false,
      draft: false,
      archived: { $ne: true },
      $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }],
      $or: [{ author: user._id }, { reposts: user._id }]
    }),
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id })
  ]);
  res.json({
    user,
    stats: { posts: user.isPrivate && !isMe && !isFollowing ? 0 : posts, followers, following },
    isFollowing,
    requested,
    isPrivate: user.isPrivate,
    canViewContent: isMe || !user.isPrivate || isFollowing,
    isMe
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, avatar, website, isPrivate } = req.body || {};
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > 60)) {
    return res.status(400).json({ message: 'Name must be between 1 and 60 characters' });
  }
  if (bio !== undefined && (typeof bio !== 'string' || bio.length > 160)) {
    return res.status(400).json({ message: 'Bio must be 160 characters or fewer' });
  }
  if (avatar !== undefined && (typeof avatar !== 'string' || (avatar && !/^https?:\/\//i.test(avatar)))) {
    return res.status(400).json({ message: 'Avatar must be a valid HTTP or HTTPS URL' });
  }
  if (website !== undefined && (typeof website !== 'string' || website.length > 2048 || (website && !/^https?:\/\//i.test(website)))) {
    return res.status(400).json({ message: 'Website must be a valid HTTP or HTTPS URL' });
  }
  if (isPrivate !== undefined && typeof isPrivate !== 'boolean') {
    return res.status(400).json({ message: 'isPrivate must be a boolean' });
  }
  const booleanFields = [
    'showActivityStatus', 'allowMessageRequests', 'allowTagging', 'allowMentions',
    'allowSharing', 'hideLikeCounts', 'hideViewCounts', 'commentsEnabled'
  ];
  const booleanUpdates = {};
  for (const field of booleanFields) {
    if (req.body?.[field] !== undefined) {
      if (typeof req.body[field] !== 'boolean') return res.status(400).json({ message: `${field} must be a boolean` });
      booleanUpdates[field] = req.body[field];
    }
  }
  if (req.body?.sensitiveContentFilter !== undefined &&
      !['standard', 'less', 'more'].includes(req.body.sensitiveContentFilter)) {
    return res.status(400).json({ message: 'Choose a valid sensitive content filter' });
  }
  if (req.body?.theme !== undefined && !['light', 'dark'].includes(req.body.theme)) {
    return res.status(400).json({ message: 'Choose a valid theme' });
  }
  const notificationUpdates = {};
  if (req.body?.notificationPreferences !== undefined) {
    const preferences = req.body.notificationPreferences;
    const allowedPreferences = ['likes', 'comments', 'follows', 'mentions', 'stories', 'messages'];
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences) ||
        Object.keys(preferences).some((key) => !allowedPreferences.includes(key))) {
      return res.status(400).json({ message: 'Notification preferences contain an unsupported setting' });
    }
    for (const [key, value] of Object.entries(preferences)) {
      if (typeof value !== 'boolean') return res.status(400).json({ message: `${key} notification preference must be true or false` });
      notificationUpdates[`notificationPreferences.${key}`] = value;
    }
  }
  const updates = {
    ...(name !== undefined && { name: name.trim() }),
    ...(bio !== undefined && { bio }),
    ...(avatar !== undefined && { avatar }),
    ...(website !== undefined && { website: website.trim() }),
    ...(isPrivate !== undefined && { isPrivate }),
    ...booleanUpdates,
    ...(req.body?.sensitiveContentFilter !== undefined && { sensitiveContentFilter: req.body.sensitiveContentFilter }),
    ...(req.body?.theme !== undefined && { theme: req.body.theme }),
    ...notificationUpdates
  };
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  res.json({ user });
});

export const getConnections = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' });
  if (!user) return res.status(404).json({ message: 'User not found' });
  const isMe = user._id.equals(req.user._id);
  const isFollowing = isMe || Boolean(await Follow.exists({ follower: req.user._id, following: user._id }));
  if (user.isPrivate && !isFollowing) {
    return res.status(403).json({ message: 'Follow this private account to view its connections' });
  }
  const field = req.params.kind === 'followers' ? 'following' : 'follower';
  const edges = await Follow.find({ [field]: user._id }).populate(
    req.params.kind === 'followers' ? 'follower' : 'following',
    'username name avatar bio website isPrivate'
  );
  res.json({ users: edges.map((edge) => req.params.kind === 'followers' ? edge.follower : edge.following) });
});

export const discoverUsers = asyncHandler(async (req, res) => {
  const following = req.user ? await Follow.find({ follower: req.user._id }).distinct('following') : [];
  const requestedLimit = Number(req.query.limit);
  const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 50)
    : 12;
  const excludedIds = [...following, req.user._id];
  const mutualCandidates = following.length
    ? await Follow.aggregate([
      { $match: { follower: { $in: following }, following: { $nin: excludedIds } } },
      { $group: { _id: '$following', mutualCount: { $sum: 1 } } },
      { $sort: { mutualCount: -1, _id: 1 } },
      { $limit: limit }
    ])
    : [];
  const mutualIds = mutualCandidates.map((candidate) => candidate._id);
  const recommended = mutualIds.length
    ? await User.find({ _id: { $in: mutualIds }, accountStatus: 'active' }).select('username name avatar bio')
    : [];
  const usersById = new Map(recommended.map((person) => [String(person._id), person]));
  const users = mutualIds.map((id) => usersById.get(String(id))).filter(Boolean);
  if (users.length < limit) {
    const additional = await User.find({
      accountStatus: 'active',
      _id: { $nin: [...excludedIds, ...mutualIds] }
    }).select('username name avatar bio').sort({ createdAt: -1 }).limit(limit - users.length);
    users.push(...additional);
  }
  res.json({ users });
});

export const search = asyncHandler(async (req, res) => {
  const term = String(req.query.q || '').trim().replace(/^@/, '').replace(/^#/, '');
  if (!term) return res.json({ users: [], posts: [], reels: [], tags: [], locations: [] });
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');
  const followingIds = await Follow.find({ follower: req.user._id }).distinct('following');
  const visibleAuthors = await User.find({
    accountStatus: 'active',
    $or: [{ isPrivate: false }, { _id: { $in: followingIds } }, { _id: req.user._id }]
  }).distinct('_id');
  const visiblePostQuery = {
    author: { $in: visibleAuthors },
    isRemoved: false,
    draft: false,
    archived: { $ne: true },
    $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }]
  };
  const [users, posts] = await Promise.all([
    User.find({ accountStatus: 'active', $or: [{ username: regex }, { name: regex }] })
      .select('username name avatar bio isPrivate')
      .sort({ username: 1 })
      .limit(20),
    Post.find({ ...visiblePostQuery, $or: [{ caption: regex }, { tags: regex }, { location: regex }] })
      .populate('author', 'username name avatar')
      .sort({ createdAt: -1 })
      .limit(30)
  ]);
  const [tags, locations] = await Promise.all([
    Post.distinct('tags', { ...visiblePostQuery, tags: regex }),
    Post.distinct('location', { ...visiblePostQuery, location: regex })
  ]);
  const viewerPosts = posts.map((post) => {
    const value = post.toJSON();
    value.liked = post.likes.some((id) => String(id) === String(req.user._id));
    value.saved = post.savedBy.some((id) => String(id) === String(req.user._id));
    value.reposted = post.reposts.some((id) => String(id) === String(req.user._id));
    return value;
  });
  res.json({
    users,
    posts: viewerPosts,
    reels: viewerPosts.filter((post) => post.mediaType === 'reel'),
    tags: tags.filter((tag) => tag.toLowerCase().includes(term.toLowerCase())).slice(0, 20),
    locations: locations.filter(Boolean).slice(0, 20)
  });
});

export const getCloseFriends = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('closeFriends', 'username name avatar');
  res.json({ users: user.closeFriends });
});

export const updateCloseFriends = asyncHandler(async (req, res) => {
  const ids = req.body.userIds;
  if (!Array.isArray(ids) || ids.length > 500) return res.status(400).json({ message: 'userIds must be an array of up to 500 IDs' });
  const uniqueIds = [...new Set(ids.map(String))].filter((id) => id !== String(req.user._id));
  const followedIds = await Follow.find({ follower: req.user._id, following: { $in: uniqueIds } }).distinct('following');
  if (followedIds.length !== uniqueIds.length) return res.status(400).json({ message: 'Close Friends must be accounts you follow' });
  await User.findByIdAndUpdate(req.user._id, { closeFriends: uniqueIds });
  res.json({ message: 'Close Friends updated' });
});

export const getHiddenStoryUsers = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('hiddenStoryFrom', 'username name avatar');
  res.json({ users: user.hiddenStoryFrom });
});

export const updateHiddenStoryUsers = asyncHandler(async (req, res) => {
  const ids = req.body.userIds;
  if (!Array.isArray(ids) || ids.length > 500 || ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return res.status(400).json({ message: 'userIds must contain up to 500 valid account IDs' });
  }
  const uniqueIds = [...new Set(ids.map(String))].filter((id) => id !== String(req.user._id));
  const activeIds = await User.find({ _id: { $in: uniqueIds }, accountStatus: 'active' }).distinct('_id');
  if (activeIds.length !== uniqueIds.length) return res.status(400).json({ message: 'Hidden story accounts must exist and be active' });
  await User.findByIdAndUpdate(req.user._id, { hiddenStoryFrom: uniqueIds });
  res.json({ message: 'Hidden story audience updated' });
});
