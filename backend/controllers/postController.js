import Post from '../models/Post.js';
import Comment from '../models/Comment.js';
import Follow from '../models/Follow.js';
import SavedCollection from '../models/SavedCollection.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { parseMusicLyrics, parsePhotoAdjustments, parseTags, supportedMediaFilters, validateMusic } from '../utils/contentValidation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../utils/createNotification.js';

const populatePost = (query) => query
  .populate('author', 'username name avatar')
  .populate({ path: 'remixOf', select: 'caption mediaType author', populate: { path: 'author', select: 'username name avatar' } })
  .populate('taggedUsers', 'username name avatar');

const canViewPost = async (post, viewerId) => {
  const author = await User.findById(post.author).select('isPrivate accountStatus');
  if (!author || author.accountStatus !== 'active') return false;
  return !author.isPrivate || author._id.equals(viewerId) ||
    Boolean(await Follow.exists({ follower: viewerId, following: author._id }));
};

const findVisiblePost = async (postId, viewerId) => {
  if (!mongoose.Types.ObjectId.isValid(postId)) return null;
  const post = await Post.findOne({ _id: postId, isRemoved: false, draft: false, archived: { $ne: true } });
  return post && await canViewPost(post, viewerId) ? post : null;
};
const postReportReasons = new Set(['spam', 'harassment', 'inappropriate', 'impersonation', 'other']);

const getVisibleAuthorIds = async (viewerId) => {
  const [followingIds, currentUser] = await Promise.all([
    Follow.find({ follower: viewerId }).distinct('following'),
    User.findById(viewerId).select('mutedUsers')
  ]);
  const mutedIds = currentUser?.mutedUsers || [];
  const mutedSet = new Set(mutedIds.map(String));
  const visibleFollowingIds = followingIds.filter((id) => !mutedSet.has(String(id)));
  const visibleAuthorIds = await User.find({
    accountStatus: 'active',
    _id: { $nin: mutedIds },
    $or: [{ isPrivate: false }, { _id: { $in: visibleFollowingIds } }, { _id: viewerId }]
  }).distinct('_id');
  const allowed = new Set(visibleAuthorIds.map(String));
  const feedAuthorIds = [...new Set([...visibleFollowingIds, viewerId].map(String))]
    .filter((id) => allowed.has(id));
  return { followingIds: visibleFollowingIds, visibleAuthorIds, feedAuthorIds };
};

const resolveTaggedUsers = async (value) => {
  if (value === undefined || value === null || value === '') return { users: [], error: '' };
  const values = typeof value === 'string' ? value.split(/[,\s]+/) : Array.isArray(value) ? value : null;
  if (!values) return { users: [], error: 'Tagged users must be a list of usernames' };
  const usernames = [...new Set(values.map((item) => String(item).replace(/^@/, '').trim().toLowerCase()).filter(Boolean))];
  if (usernames.length > 20 || usernames.some((username) => !/^[a-z0-9._]{3,30}$/.test(username))) {
    return { users: [], error: 'Tag up to 20 valid usernames' };
  }
  if (!usernames.length) return { users: [], error: '' };
  const users = await User.find({ username: { $in: usernames }, accountStatus: 'active' }).select('_id username');
  if (users.length !== usernames.length) return { users: [], error: 'One or more tagged accounts could not be found' };
  return { users: users.map((user) => user._id), error: '' };
};
const withViewerState = (posts, userId) => posts.map((post) => {
  const value = typeof post.toJSON === 'function' ? post.toJSON() : post;
  const views = post.views || value.views || [];
  value.liked = (post.likes || []).some((id) => String(id?._id || id) === String(userId));
  value.saved = (post.savedBy || []).some((id) => String(id?._id || id) === String(userId));
  value.reposted = (post.reposts || []).some((id) => String(id?._id || id) === String(userId));
  value.interested = (post.interestedBy || []).some((id) => String(id?._id || id) === String(userId));
  value.notInterested = (post.notInterestedBy || []).some((id) => String(id?._id || id) === String(userId));
  value.viewCount = views.length;
  delete value.views;
  return value;
});
export const withProfileRepostState = (posts, profileUserId) => posts.map((post) => ({
  ...post,
  profileRepost: (post.reposts || []).some((id) => String(id?._id || id) === String(profileUserId))
}));

export const feed = asyncHandler(async (req, res) => {
  const { visibleAuthorIds, feedAuthorIds } = await getVisibleAuthorIds(req.user._id);
  const posts = await populatePost(Post.find({
    isRemoved: false,
    draft: false,
    archived: { $ne: true },
    $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }],
    notInterestedBy: { $ne: req.user._id },
    $or: [
      { author: { $in: feedAuthorIds } },
      { reposts: { $in: feedAuthorIds }, author: { $in: visibleAuthorIds } }
    ]
  }).sort({ createdAt: -1 }).limit(50));
  res.json({ posts: withViewerState(posts, req.user._id) });
});

export const trackPostView = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (post.mediaType !== 'reel') return res.status(400).json({ message: 'Only reel views are tracked here' });
  await Post.updateOne({ _id: post._id }, { $addToSet: { views: req.user._id } });
  const updated = await Post.findById(post._id).select('views');
  res.json({ viewCount: updated.views.length, viewed: !post.views.some((id) => id.equals(req.user._id)) });
});

export const reportPost = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (post.author.equals(req.user._id)) return res.status(400).json({ message: 'You cannot report your own post' });

  const { reason, details = '' } = req.body || {};
  if (!postReportReasons.has(reason)) return res.status(400).json({ message: 'Choose a valid report reason' });
  if (typeof details !== 'string' || details.length > 500) {
    return res.status(400).json({ message: 'Report details must be 500 characters or fewer' });
  }
  if (await Report.exists({ reporter: req.user._id, post: post._id, status: { $in: ['open', 'reviewed'] } })) {
    return res.status(409).json({ message: 'You have already reported this post' });
  }

  await Report.create({
    reporter: req.user._id,
    reportedUser: post.author,
    post: post._id,
    reason,
    details: details.trim()
  });
  res.status(201).json({ message: 'Thanks. Your report has been sent to the Snapgram team.' });
});

export const explore = asyncHandler(async (req, res) => {
  const currentUser = await User.findById(req.user._id).select('mutedUsers');
  const publicAuthors = await User.find({
    isPrivate: false,
    accountStatus: 'active',
    _id: { $nin: currentUser?.mutedUsers || [] }
  }).distinct('_id');
  const posts = await Post.aggregate([
    { $match: { author: { $in: publicAuthors }, isRemoved: false, draft: false, archived: { $ne: true }, $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }], notInterestedBy: { $ne: req.user._id } } },
    { $addFields: { likesCount: { $size: { $ifNull: ['$likes', []] } } } },
    { $sort: { likesCount: -1, createdAt: -1 } },
    { $limit: 60 },
    { $lookup: { from: 'users', localField: 'author', foreignField: '_id', as: 'author' } },
    { $unwind: '$author' },
    { $project: { 'author.password': 0, 'author.refreshTokenHash': 0, 'author.closeFriends': 0 } }
  ]);
  res.json({ posts: withViewerState(posts, req.user._id) });
});

export const reels = asyncHandler(async (req, res) => {
  const { visibleAuthorIds, followingIds } = await getVisibleAuthorIds(req.user._id);
  const posts = await populatePost(Post.find({ author: { $in: visibleAuthorIds }, isRemoved: false, draft: false, archived: { $ne: true }, mediaType: 'reel', $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }], notInterestedBy: { $ne: req.user._id } })
    .sort({ createdAt: -1 }).limit(60));
  const following = new Set(followingIds.map(String));
  res.json({ posts: withViewerState(posts, req.user._id).map((post) => ({
    ...post,
    creatorFollowing: following.has(String(post.author._id))
  })) });
});

export const getDrafts = asyncHandler(async (req, res) => {
  const posts = await populatePost(Post.find({
    author: req.user._id,
    isRemoved: false,
    draft: true
  }).sort({ updatedAt: -1 }).limit(100));
  res.json({ posts: withViewerState(posts, req.user._id) });
});

export const getArchivedPosts = asyncHandler(async (req, res) => {
  const posts = await populatePost(Post.find({
    author: req.user._id,
    isRemoved: false,
    draft: false,
    archived: true
  }).sort({ updatedAt: -1 }).limit(100));
  res.json({ posts: withViewerState(posts, req.user._id) });
});

export const createPost = asyncHandler(async (req, res) => {
  const { imageUrl, caption = '', mediaType = 'photo', filter = 'natural', musicUrl = '', musicTitle = '' } = req.body;
  const imageUrls = req.body.imageUrls === undefined ? [imageUrl] : req.body.imageUrls;
  if (!Array.isArray(imageUrls) || imageUrls.length < 1 || imageUrls.length > 10 ||
      imageUrls.some((url) => typeof url !== 'string' || !/^https?:\/\//i.test(url))) {
    return res.status(400).json({ message: 'Add between 1 and 10 valid HTTP or HTTPS media URLs' });
  }
  if (mediaType === 'reel' && imageUrls.length !== 1) {
    return res.status(400).json({ message: 'Reels can contain only one video' });
  }
  for (const field of ['hideLikeCounts', 'hideViewCounts', 'commentsEnabled', 'draft']) {
    if (req.body[field] !== undefined && typeof req.body[field] !== 'boolean') {
      return res.status(400).json({ message: `${field} must be a boolean` });
    }
  }
  if (req.body.scheduledAt !== undefined && req.body.scheduledAt !== null) {
    const scheduledAt = new Date(req.body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      return res.status(400).json({ message: 'Schedule time must be a valid future date' });
    }
  }
  if (!['photo', 'reel'].includes(mediaType)) return res.status(400).json({ message: 'Post type must be photo or reel' });
  const coverImageUrl = req.body.coverImageUrl === undefined ? '' : req.body.coverImageUrl;
  if (typeof coverImageUrl !== 'string' || (coverImageUrl && !/^https?:\/\//i.test(coverImageUrl)) ||
    (coverImageUrl && mediaType !== 'reel')) {
    return res.status(400).json({ message: 'Reel covers must be valid HTTP or HTTPS image URLs' });
  }
  if (typeof caption !== 'string' || caption.length > 2200) return res.status(400).json({ message: 'Caption must be 2200 characters or fewer' });
  if (!supportedMediaFilters.includes(filter)) return res.status(400).json({ message: 'Choose a supported media filter' });
  const { tags, error: tagError } = parseTags(req.body.tags);
  if (tagError) return res.status(400).json({ message: tagError });
  const musicError = validateMusic(musicUrl, musicTitle);
  if (musicError) return res.status(400).json({ message: musicError });
  const { lyrics: musicLyrics, error: lyricsError } = parseMusicLyrics(req.body.musicLyrics);
  if (lyricsError) return res.status(400).json({ message: lyricsError });
  if (mediaType !== 'photo' && req.body.photoAdjustments !== undefined) {
    return res.status(400).json({ message: 'Photo adjustments are only supported on photo posts' });
  }
  const { adjustments: photoAdjustments, error: adjustmentError } = parsePhotoAdjustments(
    mediaType === 'photo' ? req.body.photoAdjustments : undefined
  );
  if (adjustmentError) return res.status(400).json({ message: adjustmentError });
  let remixOf = null;
  if (req.body.remixOf) {
    if (!mongoose.Types.ObjectId.isValid(String(req.body.remixOf))) return res.status(400).json({ message: 'Remix source is invalid' });
    const source = await Post.findOne({ _id: req.body.remixOf, isRemoved: false, mediaType: 'reel' });
    if (!source || !await canViewPost(source, req.user._id)) return res.status(404).json({ message: 'The source reel could not be found' });
    remixOf = source._id;
  }
  const { users: taggedUserIds, error: taggedUsersError } = await resolveTaggedUsers(req.body.taggedUsers);
  if (taggedUsersError) return res.status(400).json({ message: taggedUsersError });
  const { users: collaboratorIds, error: collaboratorsError } = await resolveTaggedUsers(req.body.collaborators);
  if (collaboratorsError) return res.status(400).json({ message: collaboratorsError });
  const post = await Post.create({
    author: req.user._id, imageUrl: imageUrls[0], imageUrls, caption, mediaType, coverImageUrl, filter, tags, musicUrl, musicTitle, musicLyrics,
    location: typeof req.body.location === 'string' ? req.body.location.trim().slice(0, 120) : '',
    altText: typeof req.body.altText === 'string' ? req.body.altText.trim().slice(0, 1000) : '',
    taggedUsers: taggedUserIds,
    hideLikeCounts: req.body.hideLikeCounts === undefined ? req.user.hideLikeCounts === true : req.body.hideLikeCounts,
    hideViewCounts: req.body.hideViewCounts === undefined ? req.user.hideViewCounts === true : req.body.hideViewCounts,
    commentsEnabled: req.body.commentsEnabled === undefined ? req.user.commentsEnabled !== false : req.body.commentsEnabled,
    draft: req.body.draft === true,
    scheduledAt: req.body.scheduledAt ? new Date(req.body.scheduledAt) : null,
    collaborators: collaboratorIds,
    ...(mediaType === 'photo' ? { photoAdjustments } : {}),
    remixOf
  });
  await Promise.all(taggedUserIds
    .filter((userId) => !userId.equals(req.user._id))
    .map((recipient) => createNotification({
      recipient,
      actor: req.user._id,
      type: 'mention',
      post: post._id,
      targetUrl: `/profile/${req.user.username}?post=${post._id}`
    })));
  res.status(201).json({ post: await populatePost(Post.findById(post._id)) });
});

export const getPost = asyncHandler(async (req, res) => {
  const visiblePost = await findVisiblePost(req.params.postId, req.user._id);
  if (!visiblePost) return res.status(404).json({ message: 'Post not found' });
  const post = await populatePost(Post.findById(visiblePost._id));
  await Post.updateOne({ _id: post._id }, { $addToSet: { views: req.user._id } });
  const postAuthor = await User.findById(post.author._id).select('restrictedUsers');
  const comments = await Comment.find({ post: post._id }).populate('author', 'username name avatar').sort({ createdAt: 1 });
  const restrictedUsers = new Set((postAuthor?.restrictedUsers || []).map(String));
  const visibleComments = comments.filter((item) =>
    !restrictedUsers.has(String(item.author._id)) ||
    post.author._id.equals(req.user._id) ||
    item.author._id.equals(req.user._id)
  );
  const commentsWithState = visibleComments.map((item) => {
    const value = item.toJSON();
    value.liked = item.likes.some((id) => id.equals(req.user._id));
    value.likesCount = item.likes.length;
    return value;
  });
  res.json({ post: withViewerState([post], req.user._id)[0], comments: commentsWithState });
});

export const profilePosts = asyncHandler(async (req, res) => {
  const profileUserId = String(req.params.userId);
  const profileUser = await User.findOne({ _id: profileUserId, accountStatus: 'active' }).select('isPrivate');
  if (!profileUser) return res.status(404).json({ message: 'Profile not found' });
  if (profileUser.isPrivate && !profileUser._id.equals(req.user._id)) {
    const following = await Follow.exists({ follower: req.user._id, following: profileUser._id });
    if (!following) return res.json({ posts: [], private: true });
  }
  const { visibleAuthorIds, followingIds } = await getVisibleAuthorIds(req.user._id);
  const posts = await populatePost(Post.find({
    isRemoved: false,
    draft: false,
    archived: { $ne: true },
    $and: [{ $or: [{ scheduledAt: null }, { scheduledAt: { $lte: new Date() } }] }],
    $or: [
      { author: profileUserId },
      { reposts: profileUserId, author: { $in: visibleAuthorIds } }
    ]
  }).sort({ pinned: -1, createdAt: -1 }));
  const following = new Set(followingIds.map(String));
  const profileItems = withProfileRepostState(withViewerState(posts, req.user._id), profileUserId).map((post) => ({
    ...post,
    creatorFollowing: following.has(String(post.author._id))
  }));
  res.json({ posts: profileItems });
});

export const savedPosts = asyncHandler(async (req, res) => {
  const { visibleAuthorIds } = await getVisibleAuthorIds(req.user._id);
  const posts = await populatePost(Post.find({ author: { $in: visibleAuthorIds }, savedBy: req.user._id, isRemoved: false, draft: false, archived: { $ne: true } }).sort({ createdAt: -1 }));
  res.json({ posts: withViewerState(posts, req.user._id) });
});

export const listSavedCollections = asyncHandler(async (req, res) => {
  const collections = await SavedCollection.find({ owner: req.user._id }).sort({ updatedAt: -1, createdAt: -1 });
  res.json({ collections: collections.map((collection) => ({
    _id: collection._id,
    name: collection.name,
    postCount: collection.posts.length,
    createdAt: collection.createdAt,
    updatedAt: collection.updatedAt
  })) });
});

export const createSavedCollection = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 60) return res.status(400).json({ message: 'Collection name must be between 1 and 60 characters' });
  const exists = await SavedCollection.exists({ owner: req.user._id, name });
  if (exists) return res.status(409).json({ message: 'A collection with this name already exists' });
  const collection = await SavedCollection.create({ owner: req.user._id, name });
  res.status(201).json({ collection: { _id: collection._id, name: collection.name, postCount: 0 } });
});

export const renameSavedCollection = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.collectionId)) return res.status(400).json({ message: 'Collection ID is invalid' });
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 60) return res.status(400).json({ message: 'Collection name must be between 1 and 60 characters' });
  const collection = await SavedCollection.findOne({ _id: req.params.collectionId, owner: req.user._id });
  if (!collection) return res.status(404).json({ message: 'Saved collection not found' });
  const duplicate = await SavedCollection.exists({ owner: req.user._id, name, _id: { $ne: collection._id } });
  if (duplicate) return res.status(409).json({ message: 'A collection with this name already exists' });
  collection.name = name;
  await collection.save();
  res.json({ collection: { _id: collection._id, name: collection.name, postCount: collection.posts.length } });
});

export const deleteSavedCollection = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.collectionId)) return res.status(400).json({ message: 'Collection ID is invalid' });
  const collection = await SavedCollection.findOneAndDelete({ _id: req.params.collectionId, owner: req.user._id });
  if (!collection) return res.status(404).json({ message: 'Saved collection not found' });
  res.json({ deleted: true });
});

export const getSavedCollection = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.collectionId)) return res.status(400).json({ message: 'Collection ID is invalid' });
  const collection = await SavedCollection.findOne({ _id: req.params.collectionId, owner: req.user._id });
  if (!collection) return res.status(404).json({ message: 'Saved collection not found' });
  const { visibleAuthorIds } = await getVisibleAuthorIds(req.user._id);
  const posts = await populatePost(Post.find({
    _id: { $in: collection.posts },
    author: { $in: visibleAuthorIds },
    savedBy: req.user._id,
    isRemoved: false,
    draft: false,
    archived: { $ne: true }
  }));
  const byId = new Map(posts.map((post) => [String(post._id), post]));
  res.json({
    collection: { _id: collection._id, name: collection.name, postCount: collection.posts.length },
    posts: withViewerState(collection.posts.map((id) => byId.get(String(id))).filter(Boolean), req.user._id)
  });
});

export const addPostToSavedCollection = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.collectionId)) return res.status(400).json({ message: 'Collection ID is invalid' });
  const collection = await SavedCollection.findOne({ _id: req.params.collectionId, owner: req.user._id });
  if (!collection) return res.status(404).json({ message: 'Saved collection not found' });
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  await Post.updateOne({ _id: post._id }, { $addToSet: { savedBy: req.user._id } });
  await SavedCollection.updateOne({ _id: collection._id }, { $addToSet: { posts: post._id } });
  res.json({ added: true });
});

export const removePostFromSavedCollection = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.collectionId) || !mongoose.Types.ObjectId.isValid(req.params.postId)) {
    return res.status(400).json({ message: 'Collection or post ID is invalid' });
  }
  const result = await SavedCollection.updateOne(
    { _id: req.params.collectionId, owner: req.user._id },
    { $pull: { posts: req.params.postId } }
  );
  if (!result.matchedCount) return res.status(404).json({ message: 'Saved collection not found' });
  res.json({ removed: true });
});

export const updatePost = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.postId);
  if (!post || post.isRemoved) return res.status(404).json({ message: 'Post not found' });
  if (!post.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only edit your own posts' });
  if (typeof req.body.caption !== 'string' || req.body.caption.length > 2200) return res.status(400).json({ message: 'Caption must be 2200 characters or fewer' });
  post.caption = req.body.caption;
  if (req.body.location !== undefined) {
    if (typeof req.body.location !== 'string' || req.body.location.length > 120) return res.status(400).json({ message: 'Location must be 120 characters or fewer' });
    post.location = req.body.location.trim();
  }
  if (req.body.altText !== undefined) {
    if (typeof req.body.altText !== 'string' || req.body.altText.length > 1000) return res.status(400).json({ message: 'Alt text must be 1000 characters or fewer' });
    post.altText = req.body.altText.trim();
  }
  if (req.body.taggedUsers !== undefined) {
    const { users, error } = await resolveTaggedUsers(req.body.taggedUsers);
    if (error) return res.status(400).json({ message: error });
    const previousIds = new Set(post.taggedUsers.map(String));
    post.taggedUsers = users;
    await Promise.all(users
      .filter((userId) => !previousIds.has(String(userId)) && !userId.equals(req.user._id))
      .map((recipient) => createNotification({
        recipient,
        actor: req.user._id,
        type: 'mention',
        post: post._id,
        targetUrl: `/profile/${req.user.username}?post=${post._id}`
      })));
  }
  if (req.body.coverImageUrl !== undefined) {
    if (post.mediaType !== 'reel' || typeof req.body.coverImageUrl !== 'string' ||
      (req.body.coverImageUrl && !/^https?:\/\//i.test(req.body.coverImageUrl))) {
      return res.status(400).json({ message: 'Reel covers must be valid HTTP or HTTPS image URLs' });
    }
    post.coverImageUrl = req.body.coverImageUrl.trim();
  }
  if (req.body.tags !== undefined) {
    const { tags, error } = parseTags(req.body.tags);
    if (error) return res.status(400).json({ message: error });
    post.tags = tags;
  }
  for (const field of ['hideLikeCounts', 'hideViewCounts', 'commentsEnabled', 'pinned', 'archived', 'draft']) {
    if (req.body[field] !== undefined) {
      if (typeof req.body[field] !== 'boolean') return res.status(400).json({ message: `${field} must be a boolean` });
      post[field] = req.body[field];
    }
  }
  await post.save();
  res.json({ post: await populatePost(Post.findById(post._id)) });
});

export const deletePost = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!post.author.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'You cannot delete this post' });
  await Promise.all([
    post.deleteOne(),
    Comment.deleteMany({ post: post._id }),
    SavedCollection.updateMany({ posts: post._id }, { $pull: { posts: post._id } })
  ]);
  res.json({ message: 'Post deleted' });
});

export const toggleLike = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const liked = post.likes.some((id) => id.equals(req.user._id));
  await Post.updateOne({ _id: post._id }, liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } });
  if (!liked && !post.author.equals(req.user._id)) {
    await createNotification({
      recipient: post.author, actor: req.user._id, type: 'like', post: post._id,
      targetUrl: `/profile/${req.user.username}?post=${post._id}`
    });
  }
  res.json({ liked: !liked, likesCount: post.likes.length + (liked ? -1 : 1) });
});

export const toggleSave = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const saved = post.savedBy.some((id) => id.equals(req.user._id));
  await Post.updateOne({ _id: post._id }, saved ? { $pull: { savedBy: req.user._id } } : { $addToSet: { savedBy: req.user._id } });
  if (saved) await SavedCollection.updateMany(
    { owner: req.user._id },
    { $pull: { posts: post._id } }
  );
  res.json({ saved: !saved });
});

export const toggleRepost = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const reposted = post.reposts.some((id) => id.equals(req.user._id));
  await Post.updateOne(
    { _id: post._id },
    reposted ? { $pull: { reposts: req.user._id } } : { $addToSet: { reposts: req.user._id } }
  );
  if (!reposted && !post.author.equals(req.user._id)) {
    await createNotification({
      recipient: post.author, actor: req.user._id, type: 'repost', post: post._id,
      targetUrl: `/profile/${req.user.username}?post=${post._id}`
    });
  }
  res.json({ reposted: !reposted, repostsCount: post.reposts.length + (reposted ? -1 : 1) });
});

export const setPostInterest = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const interested = req.params.preference === 'interested';
  if (!interested && req.params.preference !== 'not-interested') return res.status(400).json({ message: 'Choose a valid reel preference' });
  const selectedField = interested ? 'interestedBy' : 'notInterestedBy';
  const otherField = interested ? 'notInterestedBy' : 'interestedBy';
  const list = interested ? post.interestedBy : post.notInterestedBy;
  const alreadySelected = list.some((id) => id.equals(req.user._id));
  const update = alreadySelected
    ? { $pull: { [selectedField]: req.user._id, [otherField]: req.user._id } }
    : { $addToSet: { [selectedField]: req.user._id }, $pull: { [otherField]: req.user._id } };
  await Post.updateOne({ _id: post._id }, update);
  res.json({ interested: interested && !alreadySelected, notInterested: !interested && !alreadySelected });
});

export const addComment = asyncHandler(async (req, res) => {
  if (typeof req.body.text !== 'string' || !req.body.text.trim() || req.body.text.length > 500) return res.status(400).json({ message: 'Comment must be between 1 and 500 characters' });
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!post.commentsEnabled) return res.status(403).json({ message: 'Comments are turned off for this post' });
  let parent = null;
  if (req.body.parent) {
    if (!mongoose.Types.ObjectId.isValid(String(req.body.parent))) return res.status(400).json({ message: 'Reply target is invalid' });
    parent = await Comment.findOne({ _id: req.body.parent, post: post._id });
    if (!parent) return res.status(404).json({ message: 'Reply target not found' });
  }
  const comment = await Comment.create({ post: post._id, author: req.user._id, text: req.body.text.trim(), parent: parent?._id || null });
  if (!post.author.equals(req.user._id)) {
    await createNotification({
      recipient: post.author, actor: req.user._id, type: 'comment', post: post._id, comment: comment._id,
      targetUrl: `/profile/${req.user.username}?post=${post._id}`
    });
  }
  res.status(201).json({ comment: await comment.populate('author', 'username name avatar') });
});

export const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) return res.status(404).json({ message: 'Comment not found' });
  if (!comment.author.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'You cannot delete this comment' });
  await comment.deleteOne();
  res.json({ message: 'Comment deleted' });
});

export const toggleCommentLike = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) return res.status(404).json({ message: 'Comment not found' });
  if (!await findVisiblePost(comment.post, req.user._id)) return res.status(404).json({ message: 'Comment not found' });
  const liked = comment.likes.some((id) => id.equals(req.user._id));
  await Comment.updateOne(
    { _id: comment._id },
    liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } }
  );
  if (!liked && !comment.author.equals(req.user._id)) {
    const post = await Post.findById(comment.post).select('author');
    await createNotification({
      recipient: comment.author,
      actor: req.user._id,
      type: 'comment_like',
      comment: comment._id,
      post: comment.post,
      targetUrl: post ? `/profile/${req.user.username}?post=${post._id}` : ''
    });
  }
  res.json({ liked: !liked, likesCount: comment.likes.length + (liked ? -1 : 1) });
});

export const togglePin = asyncHandler(async (req, res) => {
  const post = await findVisiblePost(req.params.postId, req.user._id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!post.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only pin your own posts' });
  if (!post.pinned) {
    const pinnedCount = await Post.countDocuments({
      author: req.user._id,
      pinned: true,
      draft: false,
      archived: { $ne: true },
      isRemoved: false
    });
    if (pinnedCount >= 3) return res.status(409).json({ message: 'You can pin up to three posts to your profile' });
  }
  post.pinned = !post.pinned;
  await post.save();
  res.json({ pinned: post.pinned });
});
