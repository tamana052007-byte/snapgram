import mongoose from 'mongoose';
import Follow from '../models/Follow.js';
import GroupConversation from '../models/GroupConversation.js';
import Message from '../models/Message.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { emitToUser } from '../services/socketService.js';
import { createNotification } from '../utils/createNotification.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const publicUserFields = 'username name avatar showActivityStatus';
const reportReasons = new Set(['spam', 'harassment', 'inappropriate', 'impersonation', 'other']);
const mediaTypes = new Set(['photo', 'video', 'audio', 'file']);
const messagePopulation = [
  { path: 'sender', select: publicUserFields },
  { path: 'recipient', select: publicUserFields },
  { path: 'replyTo', populate: { path: 'sender', select: publicUserFields } },
  { path: 'reactions.user', select: publicUserFields },
  { path: 'readBy.user', select: publicUserFields }
];

const isMessageParticipant = async (message, userId) => {
  if (message.sender.equals(userId) || message.recipient?.equals(userId)) return true;
  if (!message.group) return false;
  return Boolean(await GroupConversation.exists({ _id: message.group, members: userId }));
};

const populateMessage = (message) => message.populate(messagePopulation);

const emitMessage = async (message, event = 'message:new') => {
  const participants = message.group
    ? await GroupConversation.findById(message.group).select('members')
    : null;
  const ids = participants?.members || [message.sender, message.recipient].filter(Boolean);
  const payload = message.toObject();
  for (const id of ids) emitToUser(id, event, payload);
};

const validatedMessageFields = (body) => {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const mediaUrl = typeof body?.mediaUrl === 'string' ? body.mediaUrl.trim() : '';
  if ((!text && !mediaUrl) || text.length > 2000) {
    return { error: 'Message must include text or media and text must be 2000 characters or fewer' };
  }
  const mediaType = mediaUrl && mediaTypes.has(body?.mediaType) ? body.mediaType : '';
  if (mediaUrl && !mediaType) return { error: 'Choose a supported media type for the attachment' };
  return { text: text || 'Shared media', mediaUrl, mediaType };
};

const canStartDirectConversation = async (sender, recipient) => {
  const [existingConversation, followsEitherWay] = await Promise.all([
    Message.exists({
      group: null,
      requestStatus: 'accepted',
      $or: [
        { sender: sender._id, recipient: recipient._id },
        { sender: recipient._id, recipient: sender._id }
      ]
    }),
    Follow.exists({
      $or: [
        { follower: sender._id, following: recipient._id },
        { follower: recipient._id, following: sender._id }
      ]
    })
  ]);
  return Boolean(existingConversation || followsEitherWay);
};

export const listConversations = asyncHandler(async (req, res) => {
  const messages = await Message.find({
    group: null,
    $and: [
      { $or: [{ sender: req.user._id }, { recipient: req.user._id }] },
      { $or: [{ requestStatus: 'accepted' }, { sender: req.user._id }] }
    ]
  })
    .sort({ createdAt: -1 })
    .limit(300)
    .populate('sender', publicUserFields)
    .populate('recipient', publicUserFields);

  const conversations = new Map();
  for (const message of messages) {
    if (!message.sender || !message.recipient) continue;
    const sentByCurrentUser = message.sender._id.equals(req.user._id);
    const otherUser = sentByCurrentUser ? message.recipient : message.sender;
    const key = String(otherUser._id);
    if (!conversations.has(key)) {
      conversations.set(key, { user: otherUser, lastMessage: message, unreadCount: 0 });
    }
    if (!sentByCurrentUser && !message.readAt && message.requestStatus === 'accepted') {
      conversations.get(key).unreadCount += 1;
    }
  }

  const groups = await GroupConversation.find({ members: req.user._id })
    .populate('members', publicUserFields)
    .sort({ updatedAt: -1 })
    .limit(100);
  if (groups.length) {
    const groupIds = groups.map((group) => group._id);
    const groupMessages = await Message.find({ group: { $in: groupIds } })
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('sender', publicUserFields);
    const latestByGroup = new Map();
    const unreadByGroup = new Map();
    for (const message of groupMessages) {
      const key = String(message.group);
      if (!latestByGroup.has(key)) latestByGroup.set(key, message);
      if (!message.sender?._id.equals(req.user._id) &&
        !message.readBy.some((receipt) => receipt.user.equals(req.user._id))) {
        unreadByGroup.set(key, (unreadByGroup.get(key) || 0) + 1);
      }
    }
    for (const group of groups) {
      const lastMessage = latestByGroup.get(String(group._id));
      conversations.set(`group:${group._id}`, {
        group: group.toObject(),
        lastMessage,
        unreadCount: unreadByGroup.get(String(group._id)) || 0
      });
    }
  }

  res.json({ conversations: [...conversations.values()] });
});

export const listMessageRequests = asyncHandler(async (req, res) => {
  const messages = await Message.find({ recipient: req.user._id, requestStatus: 'pending', group: null })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('sender', publicUserFields);
  const requests = new Map();
  for (const message of messages) {
    const id = String(message.sender._id);
    if (!requests.has(id)) requests.set(id, { user: message.sender, lastMessage: message, count: 0 });
    requests.get(id).count += 1;
  }
  res.json({ requests: [...requests.values()] });
});

export const respondToMessageRequest = asyncHandler(async (req, res) => {
  const sender = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!sender) return res.status(404).json({ message: 'User not found' });
  if (sender._id.equals(req.user._id)) return res.status(400).json({ message: 'Invalid message request' });
  const filter = { sender: sender._id, recipient: req.user._id, requestStatus: 'pending', group: null };
  const pending = await Message.exists(filter);
  if (!pending) return res.status(404).json({ message: 'Message request not found' });
  if (req.params.decision === 'accept') {
    await Message.updateMany(filter, { $set: { requestStatus: 'accepted' } });
    emitToUser(sender._id, 'message:request:accepted', { username: req.user.username });
    return res.json({ accepted: true });
  }
  await Message.deleteMany(filter);
  res.json({ accepted: false });
});

export const getConversation = asyncHandler(async (req, res) => {
  const otherUser = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' })
    .select(`${publicUserFields} +blockedUsers`);
  if (!otherUser) return res.status(404).json({ message: 'User not found' });
  if (otherUser._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot message yourself' });
  const currentUser = await User.findById(req.user._id).select('+blockedUsers');
  const user = {
    _id: otherUser._id,
    username: otherUser.username,
    name: otherUser.name,
    avatar: otherUser.avatar,
    showActivityStatus: otherUser.showActivityStatus,
    blockedByMe: currentUser.blockedUsers.some((id) => id.equals(otherUser._id)),
    blockedMe: otherUser.blockedUsers.some((id) => id.equals(req.user._id))
  };

  const pairFilter = {
    group: null,
    $and: [
      { $or: [{ sender: req.user._id, recipient: otherUser._id }, { sender: otherUser._id, recipient: req.user._id }] },
      { $or: [{ requestStatus: 'accepted' }, { sender: req.user._id }] }
    ]
  };
  const requestPending = Boolean(await Message.exists({
    sender: otherUser._id, recipient: req.user._id, requestStatus: 'pending', group: null
  }));
  const readAt = new Date();
  const readResult = await Message.updateMany(
    { sender: otherUser._id, recipient: req.user._id, requestStatus: 'accepted', readAt: null, group: null },
    { $set: { readAt } }
  );
  if (readResult.modifiedCount) emitToUser(otherUser._id, 'message:read', {
    readerId: String(req.user._id),
    conversationId: String(req.user._id),
    readAt
  });
  const messages = await Message.find(pairFilter)
    .sort({ createdAt: -1 })
    .limit(200)
    .populate(messagePopulation);

  res.json({ user, requestPending, messages: messages.reverse() });
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const otherUser = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' }).select('_id');
  if (!otherUser) return res.status(404).json({ message: 'User not found' });
  const readAt = new Date();
  const result = await Message.updateMany({
    sender: otherUser._id,
    recipient: req.user._id,
    requestStatus: 'accepted',
    readAt: null,
    group: null
  }, { $set: { readAt } });
  if (result.modifiedCount) emitToUser(otherUser._id, 'message:read', {
    readerId: String(req.user._id),
    conversationId: String(req.user._id),
    readAt
  });
  res.json({ readAt });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const fields = validatedMessageFields(req.body);
  if (fields.error) return res.status(400).json({ message: fields.error });

  const recipient = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' }).select('+blockedUsers restrictedUsers allowMessageRequests');
  if (!recipient) return res.status(404).json({ message: 'User not found' });
  if (recipient._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot message yourself' });
  const sender = await User.findById(req.user._id).select('+blockedUsers');
  const blocked = sender.blockedUsers.some((id) => id.equals(recipient._id))
    || recipient.blockedUsers.some((id) => id.equals(sender._id));
  if (blocked) return res.status(403).json({ message: 'This conversation is unavailable because one of you has blocked the other' });
  const restricted = (recipient.restrictedUsers || []).some((id) => id.equals(sender._id));
  const established = !restricted && await canStartDirectConversation(sender, recipient);
  if (!established && !recipient.allowMessageRequests) {
    return res.status(403).json({ message: 'This account is not accepting message requests' });
  }
  if (req.body?.replyTo) {
    const replyTarget = await Message.findOne({
      _id: req.body.replyTo,
      group: null,
      $and: [
        { $or: [{ sender: sender._id, recipient: recipient._id }, { sender: recipient._id, recipient: sender._id }] },
        { $or: [{ requestStatus: 'accepted' }, { sender: sender._id }] }
      ]
    });
    if (!replyTarget) return res.status(400).json({ message: 'Reply target is not in this conversation' });
  }

  const message = await Message.create({
    sender: req.user._id,
    recipient: recipient._id,
    ...fields,
    requestStatus: established ? 'accepted' : 'pending',
    replyTo: req.body?.replyTo || null,
    disappearing: req.body?.disappearing === true,
    expiresAt: req.body?.disappearing === true ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null
  });
  await populateMessage(message);
  await emitMessage(message);
  await createNotification({
    recipient: recipient._id,
    actor: req.user._id,
    type: established ? 'message' : 'message_request',
    message: message._id
  });
  res.status(201).json({ message });
});

export const createGroupConversation = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const memberIds = Array.isArray(req.body?.members) ? [...new Set(req.body.members.map(String))] : [];
  if (!name || name.length > 60) return res.status(400).json({ message: 'Group name must be between 1 and 60 characters' });
  if (memberIds.length < 2 || memberIds.length > 49 || memberIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return res.status(400).json({ message: 'Choose between 2 and 49 valid members' });
  }
  if (memberIds.includes(String(req.user._id))) return res.status(400).json({ message: 'The group creator is added automatically' });
  const users = await User.find({ _id: { $in: memberIds }, accountStatus: 'active' }).select('_id +blockedUsers');
  if (users.length !== memberIds.length) return res.status(400).json({ message: 'One or more selected accounts are unavailable' });
  for (const member of users) {
    const blocked = member.blockedUsers.some((id) => id.equals(req.user._id));
    if (blocked) return res.status(403).json({ message: 'A selected account has blocked you' });
  }
  const group = await GroupConversation.create({
    name,
    creator: req.user._id,
    members: [req.user._id, ...users.map((person) => person._id)]
  });
  await group.populate('members', publicUserFields);
  res.status(201).json({ group });
});

export const getGroupConversation = asyncHandler(async (req, res) => {
  const group = await GroupConversation.findOne({ _id: req.params.groupId, members: req.user._id })
    .populate('members', publicUserFields);
  if (!group) return res.status(404).json({ message: 'Group conversation not found' });
  const messages = await Message.find({ group: group._id })
    .sort({ createdAt: -1 })
    .limit(200);
  const readAt = new Date();
  const unreadBySender = new Map();
  for (const message of messages) {
    if (message.sender.equals(req.user._id)) continue;
    if (!message.readBy.some((receipt) => receipt.user.equals(req.user._id))) {
      message.readBy.push({ user: req.user._id, readAt });
      const senderId = String(message.sender);
      unreadBySender.set(senderId, [...(unreadBySender.get(senderId) || []), String(message._id)]);
      await message.save();
    }
  }
  for (const [senderId, messageIds] of unreadBySender) emitToUser(senderId, 'message:read', {
    readerId: String(req.user._id),
    groupId: String(group._id),
    messageIds,
    readAt
  });
  await Promise.all(messages.map(populateMessage));
  res.json({ group, messages: messages.reverse() });
});

export const markGroupConversationRead = asyncHandler(async (req, res) => {
  const group = await GroupConversation.findOne({ _id: req.params.groupId, members: req.user._id }).select('_id');
  if (!group) return res.status(404).json({ message: 'Group conversation not found' });
  const filter = { group: group._id, sender: { $ne: req.user._id }, 'readBy.user': { $ne: req.user._id } };
  const unread = await Message.find(filter).select('_id sender');
  if (unread.length) {
    const readAt = new Date();
    await Message.updateMany(filter, { $addToSet: { readBy: { user: req.user._id, readAt } } });
    const messageIdsBySender = new Map();
    for (const message of unread) {
      const senderId = String(message.sender);
      messageIdsBySender.set(senderId, [...(messageIdsBySender.get(senderId) || []), String(message._id)]);
    }
    for (const [senderId, messageIds] of messageIdsBySender) {
      emitToUser(senderId, 'message:read', {
        readerId: String(req.user._id),
        groupId: String(group._id),
        messageIds,
        readAt
      });
    }
    return res.json({ readAt });
  }
  res.json({ readAt: null });
});

export const sendGroupMessage = asyncHandler(async (req, res) => {
  const fields = validatedMessageFields(req.body);
  if (fields.error) return res.status(400).json({ message: fields.error });
  const group = await GroupConversation.findOne({ _id: req.params.groupId, members: req.user._id });
  if (!group) return res.status(404).json({ message: 'Group conversation not found' });
  if (req.body?.replyTo) {
    const reply = await Message.findOne({ _id: req.body.replyTo, group: group._id });
    if (!reply) return res.status(400).json({ message: 'Reply target is not in this group' });
  }
  const message = await Message.create({
    sender: req.user._id,
    group: group._id,
    ...fields,
    replyTo: req.body?.replyTo || null
  });
  group.updatedAt = new Date();
  await group.save();
  await populateMessage(message);
  await emitMessage(message);
  await Promise.all(group.members
    .filter((memberId) => !memberId.equals(req.user._id))
    .map((recipient) => createNotification({
      recipient,
      actor: req.user._id,
      type: 'message',
      message: message._id,
      group: group._id
    })));
  res.status(201).json({ message });
});

export const blockUser = asyncHandler(async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot block yourself' });
  await User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: target._id } });
  res.json({ blocked: true });
});

export const unblockUser = asyncHandler(async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!target) return res.status(404).json({ message: 'User not found' });
  await User.updateOne({ _id: req.user._id }, { $pull: { blockedUsers: target._id } });
  res.json({ blocked: false });
});

export const reportUser = asyncHandler(async (req, res) => {
  const target = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot report your own account' });

  const { reason, details = '' } = req.body || {};
  if (!reportReasons.has(reason)) return res.status(400).json({ message: 'Choose a valid report reason' });
  if (typeof details !== 'string' || details.length > 500) {
    return res.status(400).json({ message: 'Report details must be 500 characters or fewer' });
  }

  await Report.create({
    reporter: req.user._id,
    reportedUser: target._id,
    reason,
    details: details.trim()
  });
  res.status(201).json({ message: 'Thanks. Your report has been sent to the Snapgram team.' });
});

export const reactToMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) return res.status(404).json({ message: 'Message not found' });
  if (!(await isMessageParticipant(message, req.user._id))) return res.status(403).json({ message: 'You cannot react to this message' });
  const emoji = typeof req.body.emoji === 'string' ? req.body.emoji.trim().slice(0, 16) : '';
  if (!emoji) return res.status(400).json({ message: 'Choose a reaction' });
  message.reactions = message.reactions.filter((reaction) => !reaction.user.equals(req.user._id));
  message.reactions.push({ user: req.user._id, emoji });
  await message.save();
  await populateMessage(message);
  await emitMessage(message, 'message:updated');
  res.json({ message });
});

export const unsendMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) return res.status(404).json({ message: 'Message not found' });
  if (!message.sender.equals(req.user._id)) return res.status(403).json({ message: 'You can only unsend your own messages' });
  if (message.unsent) return res.json({ message });
  message.text = 'This message was unsent';
  message.mediaUrl = '';
  message.mediaType = '';
  message.replyTo = null;
  message.unsent = true;
  await message.save();
  await populateMessage(message);
  await emitMessage(message, 'message:unsent');
  res.json({ message });
});

export const forwardMessage = asyncHandler(async (req, res) => {
  const original = await Message.findById(req.params.messageId);
  if (!original) return res.status(404).json({ message: 'Message not found' });
  if (!(await isMessageParticipant(original, req.user._id))) return res.status(403).json({ message: 'You cannot forward this message' });
  if (original.unsent) return res.status(400).json({ message: 'Unsent messages cannot be forwarded' });
  const recipient = await User.findOne({ username: req.params.username.toLowerCase(), accountStatus: 'active' }).select('_id +blockedUsers restrictedUsers allowMessageRequests');
  if (!recipient) return res.status(404).json({ message: 'Recipient not found' });
  if (recipient._id.equals(req.user._id)) return res.status(400).json({ message: 'You cannot forward a message to yourself' });
  const sender = await User.findById(req.user._id).select('+blockedUsers');
  if (sender.blockedUsers.some((id) => id.equals(recipient._id)) || recipient.blockedUsers.some((id) => id.equals(sender._id))) {
    return res.status(403).json({ message: 'This conversation is unavailable because one of you has blocked the other' });
  }
  const restricted = (recipient.restrictedUsers || []).some((id) => id.equals(sender._id));
  const established = !restricted && await canStartDirectConversation(sender, recipient);
  if (!established && !recipient.allowMessageRequests) return res.status(403).json({ message: 'This account is not accepting message requests' });
  const forwarded = await Message.create({
    sender: req.user._id,
    recipient: recipient._id,
    text: original.text,
    mediaUrl: original.mediaUrl,
    mediaType: original.mediaType,
    forwardedFrom: original._id,
    requestStatus: established ? 'accepted' : 'pending'
  });
  await populateMessage(forwarded);
  await emitMessage(forwarded);
  await createNotification({
    recipient: recipient._id,
    actor: req.user._id,
    type: established ? 'message' : 'message_request',
    message: forwarded._id
  });
  res.status(201).json({ message: forwarded });
});
