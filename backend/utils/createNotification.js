import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser } from '../services/socketService.js';

export const createNotification = async (data) => {
  if (String(data.recipient) === String(data.actor)) return null;
  const preferenceByType = {
    like: 'likes',
    comment_like: 'likes',
    comment: 'comments',
    follow: 'follows',
    follow_request: 'follows',
    mention: 'mentions',
    story_reaction: 'stories',
    story_reply: 'stories',
    story_vote: 'stories',
    message: 'messages',
    message_request: 'messages',
    repost: 'likes'
  };
  const preference = preferenceByType[data.type];
  if (preference) {
    const recipient = await User.findById(data.recipient).select(`notificationPreferences.${preference}`);
    if (recipient?.notificationPreferences?.[preference] === false) return null;
  }
  const notification = await Notification.create(data);
  await notification.populate([
    { path: 'actor', select: 'username name avatar' },
    { path: 'post', select: 'author', populate: { path: 'author', select: 'username' } },
    { path: 'story', select: 'author', populate: { path: 'author', select: 'username' } },
    { path: 'message', select: 'sender group', populate: { path: 'sender', select: 'username' } }
  ]);
  const payload = notification.toObject();
  if (payload.post?.author?.username) {
    payload.targetUrl = `/profile/${payload.post.author.username}?post=${payload.post._id}`;
  } else if (payload.story?.author?.username) {
    payload.targetUrl = `/?story=${payload.story._id}`;
  } else if (payload.group || payload.message?.group) {
    payload.targetUrl = `/messages/groups/${payload.group || payload.message.group}`;
  } else if (payload.type === 'message_request') {
    payload.targetUrl = '/messages?requests=1';
  } else if (payload.message?.sender?.username) {
    payload.targetUrl = `/messages/${payload.message.sender.username}`;
  } else if (payload.actor?.username) {
    payload.targetUrl = `/profile/${payload.actor.username}`;
  }
  emitToUser(data.recipient, 'notification:new', payload);
  return notification;
};
