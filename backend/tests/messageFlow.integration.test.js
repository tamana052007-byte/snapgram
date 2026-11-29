import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import connectDB from '../config/db.js';
import GroupConversation from '../models/GroupConversation.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

const request = async (baseUrl, path, { method = 'GET', body, token } = {}) => {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  return { response, data: response.status === 204 ? null : await response.json() };
};

test('message requests, conversation features, group receipts, and notification links work together', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  let server;
  let connected = false;

  try {
    await connectDB({ dbName: `snapgram_messages_${suffix}` });
    connected = true;
    await Promise.all([User.init(), Message.init(), GroupConversation.init(), Notification.init()]);
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const registerUser = async (letter) => {
      const username = `message_${suffix}${letter}`;
      const result = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: { username, name: `Message account ${letter}`, email: `${username}@messages.invalid`, password: 'message-test-password' }
      });
      assert.equal(result.response.status, 201, JSON.stringify(result.data));
      return result.data;
    };

    const sender = await registerUser('a');
    const recipient = await registerUser('b');
    const third = await registerUser('c');
    const first = await request(baseUrl, `/messages/${recipient.user.username}`, {
      method: 'POST',
      token: sender.accessToken,
      body: { text: 'Hello there' }
    });
    assert.equal(first.response.status, 201, JSON.stringify(first.data));
    assert.equal(first.data.message.requestStatus, 'pending');

    const inboxRequests = await request(baseUrl, '/messages/requests', { token: recipient.accessToken });
    assert.equal(inboxRequests.data.requests.length, 1);
    const requestNotice = await request(baseUrl, '/notifications', { token: recipient.accessToken });
    const requestNotification = requestNotice.data.notifications.find((item) => item.type === 'message_request');
    assert.equal(requestNotification.targetUrl, '/messages?requests=1');

    const accepted = await request(baseUrl, `/messages/requests/${sender.user.username}/accept`, {
      method: 'POST',
      token: recipient.accessToken
    });
    assert.equal(accepted.data.accepted, true);
    const reply = await request(baseUrl, `/messages/${sender.user.username}`, {
      method: 'POST',
      token: recipient.accessToken,
      body: { text: 'Thanks!', replyTo: first.data.message._id }
    });
    assert.equal(reply.response.status, 201, JSON.stringify(reply.data));
    assert.equal(String(reply.data.message.replyTo._id), first.data.message._id);
    const directRead = await request(baseUrl, `/messages/${recipient.user.username}/read`, {
      method: 'POST',
      token: sender.accessToken
    });
    assert.equal(directRead.response.status, 200);
    assert.ok((await Message.findById(reply.data.message._id)).readAt);

    const reacted = await request(baseUrl, `/messages/message/${first.data.message._id}/react`, {
      method: 'POST',
      token: recipient.accessToken,
      body: { emoji: '❤️' }
    });
    assert.equal(reacted.response.status, 200);
    assert.equal(reacted.data.message.reactions[0].emoji, '❤️');

    const forwarded = await request(baseUrl, `/messages/${third.user.username}/forward/${first.data.message._id}`, {
      method: 'POST',
      token: recipient.accessToken
    });
    assert.equal(forwarded.response.status, 201, JSON.stringify(forwarded.data));
    assert.equal(String(forwarded.data.message.forwardedFrom), first.data.message._id);
    const thirdRequests = await request(baseUrl, '/messages/requests', { token: third.accessToken });
    assert.equal(thirdRequests.data.requests[0].lastMessage.text, 'Hello there');

    const readConversation = await request(baseUrl, `/messages/${sender.user.username}`, { token: recipient.accessToken });
    assert.ok(readConversation.data.messages.find((item) => item._id === first.data.message._id).readAt);
    const unsent = await request(baseUrl, `/messages/message/${first.data.message._id}`, {
      method: 'DELETE',
      token: sender.accessToken
    });
    assert.equal(unsent.data.message.unsent, true);
    assert.equal(unsent.data.message.text, 'This message was unsent');

    const createdGroup = await request(baseUrl, '/messages/groups', {
      method: 'POST',
      token: sender.accessToken,
      body: { name: 'Weekend plans', members: [recipient.user._id, third.user._id] }
    });
    assert.equal(createdGroup.response.status, 201, JSON.stringify(createdGroup.data));
    const groupId = createdGroup.data.group._id;
    const initialGroup = await request(baseUrl, `/messages/groups/${groupId}`, { token: recipient.accessToken });
    assert.equal(initialGroup.data.messages.length, 0);
    const groupMessage = await request(baseUrl, `/messages/groups/${groupId}`, {
      method: 'POST',
      token: sender.accessToken,
      body: { text: 'Look at this', mediaUrl: 'https://media.example.test/shared.jpg', mediaType: 'photo' }
    });
    assert.equal(groupMessage.response.status, 201, JSON.stringify(groupMessage.data));
    const groupRead = await request(baseUrl, `/messages/groups/${groupId}/read`, {
      method: 'POST',
      token: recipient.accessToken
    });
    assert.equal(groupRead.response.status, 200);
    const openedGroup = await request(baseUrl, `/messages/groups/${groupId}`, { token: recipient.accessToken });
    const received = openedGroup.data.messages.find((item) => item._id === groupMessage.data.message._id);
    assert.ok(received.readBy.some((receipt) => String(receipt.user._id) === recipient.user._id));

    const groupNotices = await request(baseUrl, '/notifications', { token: recipient.accessToken });
    const groupNotification = groupNotices.data.notifications.find((item) => item.group === groupId);
    assert.equal(groupNotification.targetUrl, `/messages/groups/${groupId}`);
    const senderNotices = await request(baseUrl, '/notifications', { token: sender.accessToken });
    assert.ok(senderNotices.data.notifications.some((item) =>
      item.type === 'message' && item.targetUrl === `/messages/${recipient.user.username}`
    ));
    await request(baseUrl, `/messages/${recipient.user.username}/block`, { method: 'POST', token: sender.accessToken });
    const blockedList = await request(baseUrl, '/follows/lists/blocked', { token: sender.accessToken });
    assert.ok(blockedList.data.users.some((person) => person._id === recipient.user._id));
    await request(baseUrl, `/messages/${recipient.user.username}/block`, { method: 'DELETE', token: sender.accessToken });
    const notifications = await Notification.find({ recipient: recipient.user._id });
    assert.ok(notifications.some((item) => item.type === 'message'));
  } finally {
    try {
      if (connected) await mongoose.connection.dropDatabase();
    } finally {
      if (server) {
        server.closeAllConnections();
        server.close();
      }
      if (connected) await mongoose.disconnect();
    }
  }
});
