import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import connectDB from '../config/db.js';
import Follow from '../models/Follow.js';
import Story from '../models/Story.js';
import StoryArchive from '../models/StoryArchive.js';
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

test('stories, privacy, interactions, expiry, archive, and highlights follow their owners', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  let server;
  let connected = false;

  try {
    await connectDB({ dbName: `snapgram_stories_${suffix}` });
    connected = true;
    await Promise.all([User.init(), Follow.init(), Story.init(), StoryArchive.init(), StoryHighlight.init()]);
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const registerUser = async (letter) => {
      const username = `story_${suffix}${letter}`;
      const result = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: { username, name: `Story account ${letter}`, email: `${username}@stories.invalid`, password: 'story-test-password' }
      });
      assert.equal(result.response.status, 201, JSON.stringify(result.data));
      return result.data;
    };

    const author = await registerUser('a');
    const follower = await registerUser('b');
    const stranger = await registerUser('c');
    for (const target of [author, follower]) {
      const followed = target === author ? follower : author;
      const result = await request(baseUrl, `/follows/${followed.user._id}`, { method: 'POST', token: target.accessToken });
      assert.equal(result.data.following, true);
    }
    const closeFriends = await request(baseUrl, '/users/me/close-friends', {
      method: 'PUT',
      token: author.accessToken,
      body: { userIds: [follower.user._id] }
    });
    assert.equal(closeFriends.response.status, 200);
    const hideAudience = await request(baseUrl, '/users/me/hidden-stories', {
      method: 'PUT',
      token: author.accessToken,
      body: { userIds: [follower.user._id] }
    });
    assert.equal(hideAudience.response.status, 200);
    assert.deepEqual((await request(baseUrl, '/users/me/hidden-stories', { token: author.accessToken })).data.users.map((person) => person._id), [follower.user._id]);

    const invalidPoll = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/invalid.jpg', poll: { question: 'Choose', options: ['Only one'] } }
    });
    assert.equal(invalidPoll.response.status, 400);
    const invalidMention = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/invalid.jpg', mentions: '@no_such_user' }
    });
    assert.equal(invalidMention.response.status, 400);

    const publicStory = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: {
        imageUrl: 'https://media.example.test/story.jpg',
        mediaType: 'photo',
        mentions: `@${follower.user.username}`,
        stickers: [
          { text: 'Public text', x: 50, y: 50 },
          { text: 'Owner only', x: 30, y: 60, privateOnly: true }
        ],
        poll: { question: 'Choose a color', options: ['Green', 'Blue'] },
        question: 'What should I share next?'
      }
    });
    assert.equal(publicStory.response.status, 201, JSON.stringify(publicStory.data));
    const publicStoryId = publicStory.data.story._id;
    const mentionNotifications = await request(baseUrl, '/notifications', { token: follower.accessToken });
    assert.ok(mentionNotifications.data.notifications.some((item) =>
      item.type === 'mention' && item.targetUrl === `/?story=${publicStoryId}`
    ));
    const videoStory = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/story.mp4', mediaType: 'video' }
    });
    assert.equal(videoStory.response.status, 201, JSON.stringify(videoStory.data));

    const closeFriendsStory = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/close.jpg', closeFriendsOnly: true }
    });
    assert.equal(closeFriendsStory.response.status, 201);
    const hiddenFromStory = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/hidden.jpg', hiddenFrom: [follower.user._id] }
    });
    assert.equal(hiddenFromStory.response.status, 201);
    const globallyHiddenStory = await request(baseUrl, '/stories', {
      method: 'POST',
      token: author.accessToken,
      body: { imageUrl: 'https://media.example.test/account-hidden.jpg' }
    });
    assert.equal(globallyHiddenStory.response.status, 201);
    assert.equal((await request(baseUrl, `/stories/${publicStoryId}`, { token: follower.accessToken })).response.status, 404);
    assert.equal((await request(baseUrl, '/stories', { token: follower.accessToken })).data.stories.length, 0);
    const resetHiddenAudience = await request(baseUrl, '/users/me/hidden-stories', {
      method: 'PUT',
      token: author.accessToken,
      body: { userIds: [] }
    });
    assert.equal(resetHiddenAudience.response.status, 200);

    const followerStories = await request(baseUrl, '/stories', { token: follower.accessToken });
    assert.ok(followerStories.data.stories.some((story) => story._id === publicStoryId));
    assert.ok(followerStories.data.stories.some((story) => story._id === closeFriendsStory.data.story._id));
    assert.ok(!followerStories.data.stories.some((story) => story._id === hiddenFromStory.data.story._id));
    assert.ok(followerStories.data.stories.some((story) => story._id === globallyHiddenStory.data.story._id));
    assert.equal(followerStories.data.stories.find((story) => story._id === publicStoryId).stickers.length, 1);
    assert.equal(followerStories.data.stories.find((story) => story._id === publicStoryId).mentions[0].username, follower.user.username);
    assert.equal('hiddenFrom' in followerStories.data.stories[0], false);
    assert.equal((await request(baseUrl, '/stories', { token: stranger.accessToken })).data.stories.length, 0);

    const strangerRead = await request(baseUrl, `/stories/${publicStoryId}`, { token: stranger.accessToken });
    assert.equal(strangerRead.response.status, 404);
    const hiddenRead = await request(baseUrl, `/stories/${hiddenFromStory.data.story._id}`, { token: follower.accessToken });
    assert.equal(hiddenRead.response.status, 404);
    const hiddenReaction = await request(baseUrl, `/stories/${hiddenFromStory.data.story._id}/react`, {
      method: 'POST',
      token: follower.accessToken,
      body: { emoji: '❤️' }
    });
    assert.equal(hiddenReaction.response.status, 404);

    const firstView = await request(baseUrl, `/stories/${publicStoryId}`, { token: follower.accessToken });
    const repeatedView = await request(baseUrl, `/stories/${publicStoryId}`, { token: follower.accessToken });
    assert.equal(firstView.response.status, 200);
    assert.equal(firstView.data.story.poll.myVote, null);
    assert.equal(firstView.data.story.stickers[0].text, 'Public text');
    assert.equal('views' in firstView.data.story, false);
    assert.equal(repeatedView.response.status, 200);
    assert.equal((await Story.findById(publicStoryId)).views.length, 1);

    const reaction = await request(baseUrl, `/stories/${publicStoryId}/react`, {
      method: 'POST',
      token: follower.accessToken,
      body: { emoji: '❤️' }
    });
    assert.equal(reaction.response.status, 200);
    const answer = await request(baseUrl, `/stories/${publicStoryId}/reply`, {
      method: 'POST',
      token: follower.accessToken,
      body: { text: 'Share a video!' }
    });
    assert.equal(answer.response.status, 201);
    const vote = await request(baseUrl, `/stories/${publicStoryId}/poll/1`, { method: 'POST', token: follower.accessToken });
    assert.equal(vote.response.status, 200);
    const authorDetails = await request(baseUrl, `/stories/${publicStoryId}`, { token: author.accessToken });
    assert.equal(authorDetails.data.story.viewCount, 1);
    assert.equal(authorDetails.data.story.viewers[0].user._id, follower.user._id);
    assert.equal(authorDetails.data.story.reactions[0].user._id, follower.user._id);
    assert.equal(authorDetails.data.story.questionReplies[0].text, 'Share a video!');
    const updatedFollowerView = await request(baseUrl, `/stories/${publicStoryId}`, { token: follower.accessToken });
    assert.equal(updatedFollowerView.data.story.poll.myVote, 1);
    const storyNotifications = await request(baseUrl, '/notifications', { token: author.accessToken });
    for (const type of ['story_reaction', 'story_reply', 'story_vote']) {
      assert.ok(storyNotifications.data.notifications.some((item) =>
        item.type === type && item.story._id === publicStoryId && item.targetUrl === `/?story=${publicStoryId}`
      ));
    }

    const archive = await request(baseUrl, '/stories/archive', { token: author.accessToken });
    assert.equal(archive.response.status, 200);
    assert.equal(archive.data.stories.length, 5);
    const publicArchiveId = String(archive.data.stories.find((item) => String(item.storyId) === publicStoryId)._id);
    const videoArchiveId = String(archive.data.stories.find((item) => String(item.storyId) === String(videoStory.data.story._id))._id);
    const hiddenArchiveId = String(archive.data.stories.find((item) => String(item.storyId) === String(hiddenFromStory.data.story._id))._id);
    assert.equal(archive.data.stories.find((item) => String(item.storyId) === String(videoStory.data.story._id)).mediaType, 'video');
    const closeFriendsArchiveId = String(archive.data.stories.find((item) => item.closeFriendsOnly)._id);
    const createPrivateHighlight = await request(baseUrl, '/stories/highlights', {
      method: 'POST',
      token: author.accessToken,
      body: { title: 'Private', archiveIds: [closeFriendsArchiveId] }
    });
    assert.equal(createPrivateHighlight.response.status, 400);

    const createHighlight = await request(baseUrl, '/stories/highlights', {
      method: 'POST',
      token: author.accessToken,
      body: {
        title: 'My moments',
        coverImageUrl: 'https://media.example.test/cover.jpg',
        archiveIds: [publicArchiveId]
      }
    });
    assert.equal(createHighlight.response.status, 201, JSON.stringify(createHighlight.data));
    const highlightId = createHighlight.data.highlight._id;
    assert.equal(createHighlight.data.highlight.coverImageUrl, 'https://media.example.test/cover.jpg');
    await request(baseUrl, `/stories/highlights/${highlightId}/stories`, {
      method: 'POST',
      token: author.accessToken,
      body: { archiveIds: [hiddenArchiveId] }
    });
    const filteredHighlight = await request(baseUrl, `/stories/highlights/${author.user.username}`, { token: follower.accessToken });
    assert.equal(filteredHighlight.data.highlights[0].stories.length, 1);
    await request(baseUrl, `/stories/highlights/${highlightId}/stories/${hiddenArchiveId}`, {
      method: 'DELETE',
      token: author.accessToken
    });
    const updateHighlight = await request(baseUrl, `/stories/highlights/${highlightId}`, {
      method: 'PATCH',
      token: author.accessToken,
      body: { title: 'Edited moments', coverImageUrl: '' }
    });
    assert.equal(updateHighlight.response.status, 200);
    assert.equal(updateHighlight.data.highlight.title, 'Edited moments');
    assert.equal(updateHighlight.data.highlight.coverImageUrl, '');
    const addToHighlight = await request(baseUrl, `/stories/highlights/${highlightId}/stories`, {
      method: 'POST',
      token: author.accessToken,
      body: { archiveIds: [videoArchiveId] }
    });
    assert.equal(addToHighlight.response.status, 200);
    assert.equal(addToHighlight.data.highlight.stories.length, 2);
    const removeFromHighlight = await request(baseUrl, `/stories/highlights/${highlightId}/stories/${videoArchiveId}`, {
      method: 'DELETE',
      token: author.accessToken
    });
    assert.equal(removeFromHighlight.response.status, 200);
    assert.equal(removeFromHighlight.data.highlight.stories.length, 1);
    const emptyHighlight = await request(baseUrl, `/stories/highlights/${highlightId}/stories/${publicArchiveId}`, {
      method: 'DELETE',
      token: author.accessToken
    });
    assert.equal(emptyHighlight.response.status, 200);
    assert.equal(emptyHighlight.data.highlight.stories.length, 0);
    const reAdd = await request(baseUrl, `/stories/highlights/${highlightId}/stories`, {
      method: 'POST',
      token: author.accessToken,
      body: { archiveIds: [publicArchiveId] }
    });
    assert.equal(reAdd.data.addedCount, 1);
    const unauthorizedEdit = await request(baseUrl, `/stories/highlights/${highlightId}`, {
      method: 'PATCH',
      token: follower.accessToken,
      body: { title: 'Not yours' }
    });
    assert.equal(unauthorizedEdit.response.status, 403);
    const visibleHighlight = await request(baseUrl, `/stories/highlights/${author.user.username}`, { token: follower.accessToken });
    assert.equal(visibleHighlight.data.highlights[0].stories.length, 1);
    const deletedHighlight = await request(baseUrl, `/stories/highlights/${highlightId}`, { method: 'DELETE', token: author.accessToken });
    assert.equal(deletedHighlight.response.status, 200);

    const expiredStory = await Story.create({
      author: author.user._id,
      imageUrl: 'https://media.example.test/expired.jpg',
      expiresAt: new Date(Date.now() - 60_000)
    });
    const expiredRead = await request(baseUrl, `/stories/${expiredStory._id}`, { token: follower.accessToken });
    assert.equal(expiredRead.response.status, 404);
    const expiredReply = await request(baseUrl, `/stories/${expiredStory._id}/reply`, {
      method: 'POST',
      token: follower.accessToken,
      body: { text: 'Too late' }
    });
    assert.equal(expiredReply.response.status, 404);
    const deletedStory = await request(baseUrl, `/stories/${videoStory.data.story._id}`, { method: 'DELETE', token: author.accessToken });
    assert.equal(deletedStory.response.status, 200);
    assert.equal((await StoryArchive.findOne({ storyId: videoStory.data.story._id })).mediaType, 'video');
    assert.ok(mongoose.Types.ObjectId.isValid(publicArchiveId));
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
