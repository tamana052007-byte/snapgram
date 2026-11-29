import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import connectDB from '../config/db.js';
import Follow from '../models/Follow.js';
import FollowRequest from '../models/FollowRequest.js';
import Notification from '../models/Notification.js';
import Post from '../models/Post.js';
import StoryHighlight from '../models/StoryHighlight.js';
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

test('profiles and follow requests stay attached to the correct accounts', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const testDatabase = `snapgram_profile_${suffix}`;
  let server;
  let connected = false;

  try {
    await connectDB({ dbName: testDatabase });
    connected = true;
    await Promise.all([User.init(), Follow.init(), FollowRequest.init(), Post.init(), StoryHighlight.init(), Notification.init()]);
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const registerUser = async (letter) => {
      const username = `profile_${suffix}${letter}`;
      const result = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: { username, name: `Account ${letter.toUpperCase()}`, email: `${username}@profile.invalid`, password: 'profile-test-password' }
      });
      assert.equal(result.response.status, 201, JSON.stringify(result.data));
      return result.data;
    };

    const accountA = await registerUser('a');
    const accountB = await registerUser('b');
    const accountC = await registerUser('c');

    const editC = await request(baseUrl, '/users/me', {
      method: 'PATCH',
      token: accountC.accessToken,
      body: {
        name: 'Private Creator',
        bio: 'A private profile',
        avatar: 'https://images.example.test/c.jpg',
        website: 'https://creator.example.test',
        isPrivate: true
      }
    });
    assert.equal(editC.response.status, 200);
    const invalidWebsite = await request(baseUrl, '/users/me', {
      method: 'PATCH',
      token: accountC.accessToken,
      body: { website: 'javascript:alert(1)' }
    });
    assert.equal(invalidWebsite.response.status, 400);

    const editB = await request(baseUrl, '/users/me', {
      method: 'PATCH',
      token: accountB.accessToken,
      body: {
        name: 'Account B Updated',
        bio: 'Only B owns this bio',
        theme: 'dark',
        notificationPreferences: { likes: false, messages: false }
      }
    });
    assert.equal(editB.response.status, 200);
    assert.equal(editB.data.user.theme, 'dark');
    assert.equal(editB.data.user.notificationPreferences.likes, false);
    assert.equal(editB.data.user.notificationPreferences.messages, false);
    const invalidNotificationPreference = await request(baseUrl, '/users/me', {
      method: 'PATCH',
      token: accountB.accessToken,
      body: { notificationPreferences: { messages: 'off' } }
    });
    assert.equal(invalidNotificationPreference.response.status, 400);
    const profileBFromA = await request(baseUrl, `/users/${accountB.user.username}`, { token: accountA.accessToken });
    assert.equal(profileBFromA.data.user.name, 'Account B Updated');
    assert.equal(profileBFromA.data.user.bio, 'Only B owns this bio');
    assert.equal('email' in profileBFromA.data.user, false);
    assert.equal('restrictedUsers' in profileBFromA.data.user, false);
    const profileCFromA = await request(baseUrl, `/users/${accountC.user.username}`, { token: accountA.accessToken });
    assert.equal(profileCFromA.data.user.name, 'Private Creator');
    assert.equal(profileCFromA.data.user.website, 'https://creator.example.test');
    assert.equal(profileCFromA.data.canViewContent, false);
    assert.equal(profileCFromA.data.stats.posts, 0);

    await request(baseUrl, `/follows/${accountB.user._id}/restricted`, { method: 'POST', token: accountA.accessToken });
    const restrictedList = await request(baseUrl, '/follows/lists/restricted', { token: accountA.accessToken });
    assert.ok(restrictedList.data.users.some((person) => person._id === accountB.user._id));
    await request(baseUrl, `/follows/${accountB.user._id}/restricted`, { method: 'POST', token: accountA.accessToken });
    await request(baseUrl, `/follows/${accountB.user._id}/muted`, { method: 'POST', token: accountA.accessToken });
    const mutedList = await request(baseUrl, '/follows/lists/muted', { token: accountA.accessToken });
    assert.ok(mutedList.data.users.some((person) => person._id === accountB.user._id));
    await request(baseUrl, `/follows/${accountB.user._id}/muted`, { method: 'POST', token: accountA.accessToken });

    await Post.create([
      { author: accountA.user._id, imageUrl: 'https://images.example.test/a.jpg', caption: 'A public post' },
      { author: accountC.user._id, imageUrl: 'https://images.example.test/c.jpg', caption: 'C private post' },
      { author: accountA.user._id, imageUrl: 'https://images.example.test/draft.jpg', caption: 'A draft', draft: true }
    ]);
    const publicStats = await request(baseUrl, `/users/${accountA.user.username}`, { token: accountB.accessToken });
    assert.equal(publicStats.data.stats.posts, 1);
    assert.equal(publicStats.data.stats.followers, 0);

    const publicFollow = await request(baseUrl, `/follows/${accountA.user._id}`, { method: 'POST', token: accountB.accessToken });
    assert.equal(publicFollow.response.status, 201);
    assert.equal(publicFollow.data.following, true);
    const recommendations = await request(baseUrl, '/users/discover?limit=10', { token: accountB.accessToken });
    assert.ok(!recommendations.data.users.some((person) =>
      [accountA.user._id, accountB.user._id].includes(person._id)
    ));
    const followNotifications = await request(baseUrl, '/notifications', { token: accountA.accessToken });
    assert.ok(followNotifications.data.notifications.some((item) =>
      item.type === 'follow' && item.actor.username === accountB.user.username &&
      item.targetUrl === `/profile/${accountB.user.username}`
    ));
    const followerList = await request(baseUrl, `/users/${accountA.user.username}/followers`, { token: accountB.accessToken });
    assert.deepEqual(followerList.data.users.map((user) => user._id), [accountB.user._id]);
    const followingList = await request(baseUrl, `/users/${accountB.user.username}/following`, { token: accountB.accessToken });
    assert.deepEqual(followingList.data.users.map((user) => user._id), [accountA.user._id]);
    const updatedPublicStats = await request(baseUrl, `/users/${accountA.user.username}`, { token: accountB.accessToken });
    assert.equal(updatedPublicStats.data.stats.followers, 1);

    const publicUnfollow = await request(baseUrl, `/follows/${accountA.user._id}`, { method: 'POST', token: accountB.accessToken });
    assert.equal(publicUnfollow.data.following, false);
    const publicStatsAfterUnfollow = await request(baseUrl, `/users/${accountA.user.username}`, { token: accountB.accessToken });
    assert.equal(publicStatsAfterUnfollow.data.stats.followers, 0);

    await StoryHighlight.create({
      author: accountC.user._id,
      title: 'Private highlight',
      stories: [{ archiveId: new mongoose.Types.ObjectId(), imageUrl: 'https://images.example.test/highlight.jpg', storyCreatedAt: new Date() }]
    });
    assert.equal((await request(baseUrl, `/users/${accountC.user.username}/followers`, { token: accountB.accessToken })).response.status, 403);
    assert.equal((await request(baseUrl, `/stories/highlights/${accountC.user.username}`, { token: accountB.accessToken })).response.status, 403);
    const hiddenPosts = await request(baseUrl, `/posts/user/${accountC.user._id}`, { token: accountB.accessToken });
    assert.equal(hiddenPosts.data.posts.length, 0);
    assert.equal(hiddenPosts.data.private, true);

    const requestA = await request(baseUrl, `/follows/${accountC.user._id}`, { method: 'POST', token: accountA.accessToken });
    assert.equal(requestA.response.status, 201);
    assert.equal(requestA.data.following, false);
    assert.equal(requestA.data.requested, true);
    const followRequestNotifications = await request(baseUrl, '/notifications', { token: accountC.accessToken });
    assert.ok(followRequestNotifications.data.notifications.some((item) =>
      item.type === 'follow_request' && item.actor.username === accountA.user.username
    ));
    const requestB = await request(baseUrl, `/follows/${accountC.user._id}`, { method: 'POST', token: accountB.accessToken });
    assert.equal(requestB.response.status, 201);
    assert.equal(requestB.data.requested, true);
    const pendingProfile = await request(baseUrl, `/users/${accountC.user.username}`, { token: accountB.accessToken });
    assert.equal(pendingProfile.data.requested, true);
    assert.equal(pendingProfile.data.isFollowing, false);
    assert.equal(pendingProfile.data.canViewContent, false);

    const pendingForC = await request(baseUrl, '/follows/requests', { token: accountC.accessToken });
    assert.deepEqual(new Set(pendingForC.data.users.map((user) => user._id)), new Set([accountA.user._id, accountB.user._id]));
    const unauthorizedApproval = await request(baseUrl, `/follows/requests/${accountB.user._id}/approve`, { method: 'POST', token: accountA.accessToken });
    assert.equal(unauthorizedApproval.response.status, 404);

    const declined = await request(baseUrl, `/follows/requests/${accountA.user._id}/deny`, { method: 'POST', token: accountC.accessToken });
    assert.equal(declined.response.status, 200);
    assert.equal(declined.data.approved, false);
    const requestAgain = await request(baseUrl, `/follows/${accountC.user._id}`, { method: 'POST', token: accountA.accessToken });
    assert.equal(requestAgain.data.requested, true);
    const cancelRequest = await request(baseUrl, `/follows/${accountC.user._id}`, { method: 'POST', token: accountA.accessToken });
    assert.equal(cancelRequest.data.requested, false);

    const approved = await request(baseUrl, `/follows/requests/${accountB.user._id}/approve`, { method: 'POST', token: accountC.accessToken });
    assert.equal(approved.response.status, 200);
    assert.equal(approved.data.approved, true);
    const approvedProfile = await request(baseUrl, `/users/${accountC.user.username}`, { token: accountB.accessToken });
    assert.equal(approvedProfile.data.isFollowing, true);
    assert.equal(approvedProfile.data.canViewContent, true);
    assert.equal(approvedProfile.data.stats.posts, 1);
    const visiblePrivatePosts = await request(baseUrl, `/posts/user/${accountC.user._id}`, { token: accountB.accessToken });
    assert.equal(visiblePrivatePosts.data.posts.length, 1);
    const visibleHighlights = await request(baseUrl, `/stories/highlights/${accountC.user.username}`, { token: accountB.accessToken });
    assert.equal(visibleHighlights.data.highlights.length, 1);
    const privateFollowers = await request(baseUrl, `/users/${accountC.user.username}/followers`, { token: accountB.accessToken });
    assert.deepEqual(privateFollowers.data.users.map((user) => user._id), [accountB.user._id]);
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
