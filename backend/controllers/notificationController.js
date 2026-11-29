import Notification from '../models/Notification.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ recipient: req.user._id })
    .populate('actor', 'username name avatar')
    .populate({
      path: 'post',
      select: 'imageUrl mediaType caption author',
      populate: { path: 'author', select: 'username' }
    })
    .populate({
      path: 'story',
      select: 'author',
      populate: { path: 'author', select: 'username' }
    })
    .populate({
      path: 'message',
      select: 'sender group',
      populate: { path: 'sender', select: 'username' }
    })
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ notifications: notifications.map((notification) => {
    const item = notification.toObject();
    if (item.post?.author?.username) {
      item.targetUrl = `/profile/${item.post.author.username}?post=${item.post._id}`;
    } else if (item.story?.author?.username) {
      item.targetUrl = `/?story=${item.story._id}`;
    } else if (item.group) {
      item.targetUrl = `/messages/groups/${item.group}`;
    } else if (item.message?.group) {
      item.targetUrl = `/messages/groups/${item.message.group}`;
    } else if (item.type === 'message_request') {
      item.targetUrl = '/messages?requests=1';
    } else if (item.message?.sender?.username) {
      item.targetUrl = `/messages/${item.message.sender.username}`;
    } else if (item.actor?.username) {
      item.targetUrl = `/profile/${item.actor.username}`;
    }
    return item;
  }) });
});

export const markNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { $set: { read: true } });
  res.json({ message: 'Notifications marked as read' });
});
