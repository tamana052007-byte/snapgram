import Story from '../models/Story.js';
import StoryArchive from '../models/StoryArchive.js';
import StoryHighlight from '../models/StoryHighlight.js';
import Follow from '../models/Follow.js';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { parseMusicLyrics, parseStoryStickers, parseTags, supportedMediaFilters, validateMusic } from '../utils/contentValidation.js';
import { canViewStory } from '../utils/storyVisibility.js';
import { presentPublicHighlight, presentPublicStory } from '../utils/storyPresentation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../utils/createNotification.js';

const storyAuthorFields = 'username name avatar closeFriends hiddenStoryFrom';

const findAccessibleStory = async (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.storyId)) return { story: null, isAuthor: false };
  const story = await Story.findOne({ _id: req.params.storyId, expiresAt: { $gt: new Date() } })
    .populate('author', storyAuthorFields)
    .populate('mentions', 'username name avatar');
  if (!story) return { story: null, isAuthor: false };
  const isAuthor = story.author._id.equals(req.user._id);
  const followsAuthor = isAuthor || Boolean(await Follow.exists({ follower: req.user._id, following: story.author._id }));
  return canViewStory(story, req.user._id, followsAuthor) ? { story, isAuthor } : { story: null, isAuthor: false };
};

const parseMentions = async (input) => {
  if (input === undefined || input === null || input === '') return { mentions: [], error: '' };
  const values = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,\s]+/) : null;
  if (!values || values.length > 20 || values.some((value) => typeof value !== 'string')) {
    return { mentions: [], error: 'Mentions must be a list of up to 20 usernames' };
  }
  const usernames = [...new Set(values.map((value) => value.trim().replace(/^@/, '').toLowerCase()).filter(Boolean))];
  if (usernames.some((username) => !/^[a-z0-9_.]{1,30}$/.test(username))) {
    return { mentions: [], error: 'Enter valid usernames for story mentions' };
  }
  const users = await User.find({ username: { $in: usernames }, accountStatus: 'active' }).select('_id username');
  if (users.length !== usernames.length) return { mentions: [], error: 'One or more mentioned accounts do not exist' };
  return { mentions: users.map((person) => person._id), error: '' };
};

const parseStoryPoll = (input) => {
  if (input === undefined || input === null || input === '') return { poll: undefined, error: '' };
  if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.question !== 'string' ||
    !input.question.trim() || input.question.trim().length > 80 || !Array.isArray(input.options) ||
    input.options.length < 2 || input.options.length > 4 ||
    input.options.some((option) => typeof option !== 'string' || !option.trim() || option.trim().length > 40)) {
    return { poll: undefined, error: 'Polls need a question and 2 to 4 options of up to 40 characters each' };
  }
  return { poll: { question: input.question.trim(), options: input.options.map((option) => option.trim()) }, error: '' };
};

const archiveStoryFields = (story) => ({
  author: story.author,
  storyId: story._id,
  imageUrl: story.imageUrl,
  mediaType: story.mediaType,
  caption: story.caption,
  closeFriendsOnly: story.closeFriendsOnly,
  hiddenFrom: story.hiddenFrom,
  filter: story.filter,
  tags: story.tags,
  mentions: story.mentions,
  musicUrl: story.musicUrl,
  musicTitle: story.musicTitle,
  musicLyrics: story.musicLyrics,
  stickers: story.stickers,
  storyCreatedAt: story.createdAt
});

const highlightStoryFields = (story) => ({
  archiveId: story._id,
  imageUrl: story.imageUrl,
  mediaType: story.mediaType,
  caption: story.caption,
  filter: story.filter,
  tags: story.tags,
  mentions: story.mentions,
  hiddenFrom: story.hiddenFrom,
  musicUrl: story.musicUrl,
  musicTitle: story.musicTitle,
  musicLyrics: story.musicLyrics,
  stickers: story.stickers,
  storyCreatedAt: story.storyCreatedAt
});

export const getStories = asyncHandler(async (req, res) => {
  const followed = await Follow.find({ follower: req.user._id }).distinct('following');
  const ids = [...followed, req.user._id];
  const stories = await Story.find({ author: { $in: ids }, expiresAt: { $gt: new Date() } })
    .populate('author', storyAuthorFields).populate('mentions', 'username name avatar').sort({ createdAt: 1 });
  const visible = stories.filter((story) => canViewStory(story, req.user._id, true));
  res.json({ stories: visible.map((story) => presentPublicStory(story, req.user._id)) });
});

export const getStory = asyncHandler(async (req, res) => {
  const { story, isAuthor } = await findAccessibleStory(req);
  if (!story) return res.status(404).json({ message: 'Story not found or expired' });
  if (!isAuthor && !story.views.some((view) => view.user.equals(req.user._id))) {
    story.views.push({ user: req.user._id });
    await story.save();
  }
  await story.populate([
    { path: 'views.user', select: 'username name avatar' },
    { path: 'reactions.user', select: 'username name avatar' },
    { path: 'questionReplies.user', select: 'username name avatar' }
  ]);
  const presentedStory = presentPublicStory(story, req.user._id);
  if (isAuthor) {
    presentedStory.viewCount = story.views.length;
    presentedStory.viewers = story.views.map(({ user, viewedAt }) => ({ user, viewedAt }));
    presentedStory.reactions = story.reactions;
    presentedStory.questionReplies = story.questionReplies;
  }
  res.json({ story: presentedStory });
});

export const createStory = asyncHandler(async (req, res) => {
  const { imageUrl, caption = '', closeFriendsOnly = false, filter = 'natural', musicUrl = '', musicTitle = '', mediaType = 'photo' } = req.body;
  if (typeof imageUrl !== 'string' || !/^https?:\/\//i.test(imageUrl)) return res.status(400).json({ message: 'A valid HTTP or HTTPS media URL is required' });
  if (!['photo', 'video'].includes(mediaType)) return res.status(400).json({ message: 'Story media must be a photo or video' });
  if (typeof caption !== 'string' || caption.length > 200) return res.status(400).json({ message: 'Story caption must be 200 characters or fewer' });
  if (typeof closeFriendsOnly !== 'boolean') return res.status(400).json({ message: 'closeFriendsOnly must be true or false' });
  if (!supportedMediaFilters.includes(filter)) return res.status(400).json({ message: 'Choose a supported story filter' });
  const { tags, error: tagError } = parseTags(req.body.tags);
  if (tagError) return res.status(400).json({ message: tagError });
  const musicError = validateMusic(musicUrl, musicTitle);
  if (musicError) return res.status(400).json({ message: musicError });
  const { lyrics: musicLyrics, error: lyricsError } = parseMusicLyrics(req.body.musicLyrics);
  if (lyricsError) return res.status(400).json({ message: lyricsError });
  const { stickers, error: stickerError } = parseStoryStickers(req.body.stickers);
  if (stickerError) return res.status(400).json({ message: stickerError });
  const { mentions, error: mentionsError } = await parseMentions(req.body.mentions);
  if (mentionsError) return res.status(400).json({ message: mentionsError });
  const { poll, error: pollError } = parseStoryPoll(req.body.poll);
  if (pollError) return res.status(400).json({ message: pollError });
  if (req.body.allowReplies !== undefined && typeof req.body.allowReplies !== 'boolean') {
    return res.status(400).json({ message: 'allowReplies must be true or false' });
  }
  if (req.body.question !== undefined && (typeof req.body.question !== 'string' || req.body.question.length > 80)) {
    return res.status(400).json({ message: 'Question prompts must be 80 characters or fewer' });
  }
  if (req.body.hiddenFrom !== undefined && (!Array.isArray(req.body.hiddenFrom) || req.body.hiddenFrom.length > 500 ||
    req.body.hiddenFrom.some((id) => !mongoose.Types.ObjectId.isValid(id)))) {
    return res.status(400).json({ message: 'hiddenFrom must contain up to 500 valid account IDs' });
  }
  const story = await Story.create({
    author: req.user._id, imageUrl, mediaType, caption, closeFriendsOnly, filter, tags, mentions, musicUrl, musicTitle, musicLyrics, stickers,
    allowReplies: req.body.allowReplies !== false,
    hiddenFrom: req.body.hiddenFrom || [],
    poll,
    question: req.body.question?.trim() || ''
  });
  try {
    await StoryArchive.create(archiveStoryFields(story));
  } catch (error) {
    await story.deleteOne();
    throw error;
  }
  await Promise.all(mentions.map((recipient) => createNotification({
    recipient,
    actor: req.user._id,
    type: 'mention',
    story: story._id,
    targetUrl: `/?story=${story._id}`
  })));
  res.status(201).json({ story: await story.populate([{ path: 'author', select: 'username name avatar' }, { path: 'mentions', select: 'username name avatar' }]) });
});

export const deleteStory = asyncHandler(async (req, res) => {
  const story = await Story.findById(req.params.storyId);
  if (!story) return res.status(404).json({ message: 'Story not found' });
  if (!story.author.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'You cannot delete this story' });
  await story.deleteOne();
  res.json({ message: 'Story deleted' });
});

export const getStoryArchive = asyncHandler(async (req, res) => {
  const stories = await StoryArchive.find({ author: req.user._id }).populate('mentions', 'username name avatar').sort({ storyCreatedAt: -1 });
  res.json({ stories });
});

export const deleteArchivedStory = asyncHandler(async (req, res) => {
  const story = await StoryArchive.findById(req.params.archiveId);
  if (!story) return res.status(404).json({ message: 'Archived story not found' });
  if (!story.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only remove your own archived stories' });
  await story.deleteOne();
  res.json({ message: 'Archived story removed' });
});

export const createHighlight = asyncHandler(async (req, res) => {
  const { title, archiveIds, coverImageUrl = '' } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 30) {
    return res.status(400).json({ message: 'Highlight title must be between 1 and 30 characters' });
  }
  if (!Array.isArray(archiveIds) || archiveIds.length < 1 || archiveIds.length > 100) {
    return res.status(400).json({ message: 'Choose between 1 and 100 archived stories' });
  }
  if (typeof coverImageUrl !== 'string' || (coverImageUrl && !/^https?:\/\//i.test(coverImageUrl))) {
    return res.status(400).json({ message: 'Highlight cover must be a valid HTTP or HTTPS URL' });
  }
  const uniqueIds = [...new Set(archiveIds.map(String))];
  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return res.status(400).json({ message: 'One or more archived story IDs are invalid' });
  }
  const archived = await StoryArchive.find({
    _id: { $in: uniqueIds },
    author: req.user._id,
    closeFriendsOnly: false
  });
  if (archived.length !== uniqueIds.length) {
    return res.status(400).json({ message: 'Highlights can only include your archived public stories' });
  }
  const storiesById = new Map(archived.map((story) => [String(story._id), story]));
  const stories = uniqueIds.map((id) => storiesById.get(id)).map(highlightStoryFields);
  const highlight = await StoryHighlight.create({ author: req.user._id, title: title.trim(), coverImageUrl, stories });
  res.status(201).json({ highlight });
});

export const addStoriesToHighlight = asyncHandler(async (req, res) => {
  const highlight = await StoryHighlight.findById(req.params.highlightId);
  if (!highlight) return res.status(404).json({ message: 'Highlight not found' });
  if (!highlight.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only add stories to your own highlights' });
  const { archiveIds } = req.body;
  if (!Array.isArray(archiveIds) || archiveIds.length < 1 || archiveIds.length > 100) {
    return res.status(400).json({ message: 'Choose between 1 and 100 archived stories' });
  }
  const uniqueIds = [...new Set(archiveIds.map(String))];
  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return res.status(400).json({ message: 'One or more archived story IDs are invalid' });
  }
  const archived = await StoryArchive.find({
    _id: { $in: uniqueIds },
    author: req.user._id,
    closeFriendsOnly: false
  });
  if (archived.length !== uniqueIds.length) {
    return res.status(400).json({ message: 'Highlights can only include your archived public stories' });
  }
  const existingIds = new Set(highlight.stories.map((story) => String(story.archiveId)));
  const additions = archived.filter((story) => !existingIds.has(String(story._id)));
  if (highlight.stories.length + additions.length > 100) {
    return res.status(400).json({ message: 'Highlights can contain up to 100 stories' });
  }
  highlight.stories.push(...additions.map(highlightStoryFields));
  await highlight.save();
  res.json({ highlight, addedCount: additions.length });
});

export const getProfileHighlights = asyncHandler(async (req, res) => {
  const author = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' }).select('_id username name avatar isPrivate hiddenStoryFrom');
  if (!author) return res.status(404).json({ message: 'User not found' });
  const isMe = author._id.equals(req.user._id);
  const isFollowing = isMe || Boolean(await Follow.exists({ follower: req.user._id, following: author._id }));
  if (author.isPrivate && !isFollowing) return res.status(403).json({ message: 'Follow this private account to view its highlights' });
  const hiddenFromViewer = !isMe && author.hiddenStoryFrom.some((id) => id.equals(req.user._id));
  const highlights = await StoryHighlight.find({ author: author._id }).populate('stories.mentions', 'username name avatar').sort({ createdAt: -1 });
  const visibleHighlights = highlights.map((highlight) => {
    const data = highlight.toObject();
    if (!isMe) {
      data.stories = hiddenFromViewer
        ? []
        : data.stories.filter((story) => !story.hiddenFrom.some((id) => id.equals(req.user._id)));
    }
    return data;
  }).filter((highlight) => isMe || highlight.stories.length > 0);
  res.json({ highlights: visibleHighlights.map(presentPublicHighlight) });
});

export const deleteHighlight = asyncHandler(async (req, res) => {
  const highlight = await StoryHighlight.findById(req.params.highlightId);
  if (!highlight) return res.status(404).json({ message: 'Highlight not found' });
  if (!highlight.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only remove your own highlights' });
  await highlight.deleteOne();
  res.json({ message: 'Highlight removed' });
});

export const updateHighlight = asyncHandler(async (req, res) => {
  const highlight = await StoryHighlight.findById(req.params.highlightId);
  if (!highlight) return res.status(404).json({ message: 'Highlight not found' });
  if (!highlight.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only edit your own highlights' });
  const updates = {};
  if (req.body.title !== undefined) {
    if (typeof req.body.title !== 'string' || !req.body.title.trim() || req.body.title.trim().length > 30) {
      return res.status(400).json({ message: 'Highlight title must be between 1 and 30 characters' });
    }
    updates.title = req.body.title.trim();
  }
  if (req.body.coverImageUrl !== undefined) {
    if (typeof req.body.coverImageUrl !== 'string' || (req.body.coverImageUrl && !/^https?:\/\//i.test(req.body.coverImageUrl))) {
      return res.status(400).json({ message: 'Highlight cover must be a valid HTTP or HTTPS URL' });
    }
    updates.coverImageUrl = req.body.coverImageUrl.trim();
  }
  if (!Object.keys(updates).length) return res.status(400).json({ message: 'Provide a highlight title or cover to update' });
  Object.assign(highlight, updates);
  await highlight.save();
  res.json({ highlight });
});

export const removeStoryFromHighlight = asyncHandler(async (req, res) => {
  const highlight = await StoryHighlight.findById(req.params.highlightId);
  if (!highlight) return res.status(404).json({ message: 'Highlight not found' });
  if (!highlight.author.equals(req.user._id)) return res.status(403).json({ message: 'You can only edit your own highlights' });
  const before = highlight.stories.length;
  highlight.stories = highlight.stories.filter((story) => !story.archiveId.equals(req.params.archiveId));
  if (highlight.stories.length === before) return res.status(404).json({ message: 'Story not found in this highlight' });
  await highlight.save();
  res.json({ highlight, removed: true });
});

const sendStoryAccessError = (res) => res.status(404).json({ message: 'Story not found or expired' });

export const reactToStory = asyncHandler(async (req, res) => {
  const { story } = await findAccessibleStory(req);
  if (!story) return sendStoryAccessError(res);
  const emoji = typeof req.body.emoji === 'string' ? req.body.emoji.trim().slice(0, 16) : '';
  if (!emoji) return res.status(400).json({ message: 'Choose a reaction' });
  story.reactions = story.reactions.filter((reaction) => !reaction.user.equals(req.user._id));
  story.reactions.push({ user: req.user._id, emoji });
  await story.save();
  await createNotification({
    recipient: story.author._id,
    actor: req.user._id,
    type: 'story_reaction',
    story: story._id,
    targetUrl: `/?story=${story._id}`
  });
  res.json({ reaction: emoji });
});

export const answerStory = asyncHandler(async (req, res) => {
  const { story } = await findAccessibleStory(req);
  if (!story) return sendStoryAccessError(res);
  if (!story.allowReplies) return res.status(403).json({ message: 'Replies are turned off for this story' });
  const text = typeof req.body.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
  if (!text) return res.status(400).json({ message: 'Write a reply' });
  story.questionReplies = story.questionReplies.filter((reply) => !reply.user.equals(req.user._id));
  story.questionReplies.push({ user: req.user._id, text });
  await story.save();
  await createNotification({
    recipient: story.author._id,
    actor: req.user._id,
    type: 'story_reply',
    story: story._id,
    targetUrl: `/?story=${story._id}`
  });
  res.status(201).json({ reply: text });
});

export const voteStory = asyncHandler(async (req, res) => {
  const { story } = await findAccessibleStory(req);
  if (!story) return sendStoryAccessError(res);
  const option = Number(req.params.option);
  if (!Number.isInteger(option) || option < 0 || option >= (story.poll?.options?.length || 0)) {
    return res.status(400).json({ message: 'Choose a valid poll option' });
  }
  story.poll.votes = story.poll.votes.filter((vote) => !vote.user.equals(req.user._id));
  story.poll.votes.push({ user: req.user._id, option });
  await story.save();
  await createNotification({
    recipient: story.author._id,
    actor: req.user._id,
    type: 'story_vote',
    story: story._id,
    targetUrl: `/?story=${story._id}`
  });
  res.json({ option, votes: story.poll.votes.length });
});
