import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import connectDB from '../config/db.js';
import Comment from '../models/Comment.js';
import Follow from '../models/Follow.js';
import Notification from '../models/Notification.js';
import Post from '../models/Post.js';
import Report from '../models/Report.js';
import SavedCollection from '../models/SavedCollection.js';
import User from '../models/User.js';
import { uploadDirectory } from '../config/uploads.js';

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

test('posts, feed visibility, and interactions stay connected to the correct accounts', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const uploadedFiles = [];
  let server;
  let connected = false;

  try {
    await connectDB({ dbName: `snapgram_posts_${suffix}` });
    connected = true;
    await Promise.all([User.init(), Follow.init(), Post.init(), Comment.init(), Notification.init(), SavedCollection.init(), Report.init()]);
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const uploadPhoto = async (token, filename) => {
      const formData = new FormData();
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
      formData.append('file', new Blob([png], { type: 'image/png' }), filename);
      const response = await fetch(`${baseUrl}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await response.json();
      assert.equal(response.status, 201, JSON.stringify(data));
      uploadedFiles.push(path.join(uploadDirectory, path.basename(new URL(data.url).pathname)));
      return data.url;
    };
    const registerUser = async (letter) => {
      const username = `post_${suffix}${letter}`;
      const result = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: { username, name: `Post account ${letter}`, email: `${username}@posts.invalid`, password: 'post-test-password' }
      });
      assert.equal(result.response.status, 201, JSON.stringify(result.data));
      return result.data;
    };

    const creator = await registerUser('a');
    const follower = await registerUser('b');
    const stranger = await registerUser('c');
    const invalidTag = await request(baseUrl, '/posts', {
      method: 'POST',
      token: creator.accessToken,
      body: { imageUrl: 'https://images.example.test/tagged.jpg', taggedUsers: '@missing_account' }
    });
    assert.equal(invalidTag.response.status, 400);
    const followResult = await request(baseUrl, `/follows/${creator.user._id}`, {
      method: 'POST',
      token: follower.accessToken
    });
    assert.equal(followResult.data.following, true);
    const uploadedPhotoUrls = await Promise.all([
      uploadPhoto(creator.accessToken, 'first.png'),
      uploadPhoto(creator.accessToken, 'second.png')
    ]);

    const createdResult = await request(baseUrl, '/posts', {
      method: 'POST',
      token: creator.accessToken,
      body: {
        imageUrl: uploadedPhotoUrls[0],
        imageUrls: uploadedPhotoUrls,
        caption: 'A carousel #weekend',
        tags: '#weekend #friends',
        location: 'Local park',
        altText: 'Friends outdoors',
        taggedUsers: `@${follower.user.username}`,
        hideLikeCounts: true
      }
    });
    assert.equal(createdResult.response.status, 201, JSON.stringify(createdResult.data));
    const created = createdResult.data.post;
    assert.deepEqual(created.imageUrls, uploadedPhotoUrls);
    assert.equal(created.imageUrl, uploadedPhotoUrls[0]);
    assert.deepEqual(created.tags, ['weekend', 'friends']);
    assert.deepEqual(created.taggedUsers.map((person) => person._id), [follower.user._id]);

    const ownReport = await request(baseUrl, `/posts/${created._id}/report`, {
      method: 'POST',
      token: creator.accessToken,
      body: { reason: 'spam' }
    });
    assert.equal(ownReport.response.status, 400);
    const postReport = await request(baseUrl, `/posts/${created._id}/report`, {
      method: 'POST',
      token: follower.accessToken,
      body: { reason: 'spam', details: 'This appears to be spam.' }
    });
    assert.equal(postReport.response.status, 201, JSON.stringify(postReport.data));
    const storedReport = await Report.findOne({ reporter: follower.user._id, post: created._id });
    assert.ok(storedReport);
    assert.equal(String(storedReport.reportedUser), creator.user._id);
    const duplicatePostReport = await request(baseUrl, `/posts/${created._id}/report`, {
      method: 'POST',
      token: follower.accessToken,
      body: { reason: 'spam' }
    });
    assert.equal(duplicatePostReport.response.status, 409);

    const creatorFeed = await request(baseUrl, '/posts/feed', { token: creator.accessToken });
    const followerFeed = await request(baseUrl, '/posts/feed', { token: follower.accessToken });
    const strangerFeed = await request(baseUrl, '/posts/feed', { token: stranger.accessToken });
    assert.ok(creatorFeed.data.posts.some((post) => post._id === created._id));
    assert.ok(followerFeed.data.posts.some((post) => post._id === created._id));
    assert.ok(!strangerFeed.data.posts.some((post) => post._id === created._id));
    const pinned = await request(baseUrl, `/posts/${created._id}/pin`, { method: 'POST', token: creator.accessToken });
    assert.equal(pinned.data.pinned, true);
    assert.equal((await request(baseUrl, `/posts/user/${creator.user._id}`, { token: creator.accessToken })).data.posts[0].pinned, true);
    const unpinned = await request(baseUrl, `/posts/${created._id}/pin`, { method: 'POST', token: creator.accessToken });
    assert.equal(unpinned.data.pinned, false);
    await request(baseUrl, `/follows/${creator.user._id}/muted`, { method: 'POST', token: follower.accessToken });
    assert.ok(!(await request(baseUrl, '/posts/feed', { token: follower.accessToken })).data.posts.some((post) => post._id === created._id));
    await request(baseUrl, `/follows/${creator.user._id}/muted`, { method: 'POST', token: follower.accessToken });

    const liked = await request(baseUrl, `/posts/${created._id}/like`, { method: 'POST', token: follower.accessToken });
    assert.equal(liked.data.liked, true);
    assert.ok((await Post.findById(created._id)).likes.some((id) => id.equals(follower.user._id)));
    const postNotifications = await request(baseUrl, '/notifications', { token: creator.accessToken });
    assert.ok(postNotifications.data.notifications.some((item) =>
      item.type === 'like' && item.post._id === created._id &&
      item.targetUrl === `/profile/${creator.user.username}?post=${created._id}`
    ));
    const savedLikeNotifications = postNotifications.data.notifications.filter((item) => item.type === 'like').length;
    await request(baseUrl, '/users/me', {
      method: 'PATCH',
      token: creator.accessToken,
      body: { notificationPreferences: { likes: false } }
    });
    await request(baseUrl, `/posts/${created._id}/like`, { method: 'POST', token: follower.accessToken });
    await request(baseUrl, `/posts/${created._id}/like`, { method: 'POST', token: follower.accessToken });
    const mutedLikeNotifications = await request(baseUrl, '/notifications', { token: creator.accessToken });
    assert.equal(mutedLikeNotifications.data.notifications.filter((item) => item.type === 'like').length, savedLikeNotifications);
    const saved = await request(baseUrl, `/posts/${created._id}/save`, { method: 'POST', token: follower.accessToken });
    assert.equal(saved.data.saved, true);
    assert.ok((await Post.findById(created._id)).savedBy.some((id) => id.equals(follower.user._id)));
    const collectionResult = await request(baseUrl, '/posts/saved/collections', {
      method: 'POST',
      token: follower.accessToken,
      body: { name: 'Weekend favorites' }
    });
    assert.equal(collectionResult.response.status, 201, JSON.stringify(collectionResult.data));
    const collectionId = collectionResult.data.collection._id;
    const addToCollection = await request(baseUrl, `/posts/saved/collections/${collectionId}/posts/${created._id}`, {
      method: 'POST',
      token: follower.accessToken
    });
    assert.equal(addToCollection.response.status, 200);
    const collectionPosts = await request(baseUrl, `/posts/saved/collections/${collectionId}`, { token: follower.accessToken });
    assert.deepEqual(collectionPosts.data.posts.map((post) => post._id), [created._id]);
    const renamedCollection = await request(baseUrl, `/posts/saved/collections/${collectionId}`, {
      method: 'PATCH',
      token: follower.accessToken,
      body: { name: 'Favorite weekends' }
    });
    assert.equal(renamedCollection.data.collection.name, 'Favorite weekends');
    const collectionList = await request(baseUrl, '/posts/saved/collections', { token: follower.accessToken });
    assert.equal(collectionList.data.collections[0].postCount, 1);
    const removeFromCollection = await request(baseUrl, `/posts/saved/collections/${collectionId}/posts/${created._id}`, {
      method: 'DELETE',
      token: follower.accessToken
    });
    assert.equal(removeFromCollection.data.removed, true);
    const deleteCollection = await request(baseUrl, `/posts/saved/collections/${collectionId}`, {
      method: 'DELETE',
      token: follower.accessToken
    });
    assert.equal(deleteCollection.data.deleted, true);

    const searchByTag = await request(baseUrl, `/users/search?q=${encodeURIComponent('#weekend')}`, { token: follower.accessToken });
    assert.ok(searchByTag.data.tags.includes('weekend'));
    const searchByLocation = await request(baseUrl, '/users/search?q=Local%20park', { token: follower.accessToken });
    assert.ok(searchByLocation.data.locations.includes('Local park'));

    const rootComment = await request(baseUrl, `/posts/${created._id}/comments`, {
      method: 'POST',
      token: follower.accessToken,
      body: { text: 'Love this!' }
    });
    assert.equal(rootComment.response.status, 201);
    await request(baseUrl, `/follows/${follower.user._id}/restricted`, { method: 'POST', token: creator.accessToken });
    const reply = await request(baseUrl, `/posts/${created._id}/comments`, {
      method: 'POST',
      token: creator.accessToken,
      body: { text: 'Thank you!', parent: rootComment.data.comment._id }
    });
    assert.equal(reply.response.status, 201);
    assert.equal(String(reply.data.comment.parent), rootComment.data.comment._id);
    const likedComment = await request(baseUrl, `/posts/comments/${rootComment.data.comment._id}/like`, {
      method: 'POST',
      token: creator.accessToken
    });
    assert.equal(likedComment.data.liked, true);
    const postWithComments = await request(baseUrl, `/posts/${created._id}`, { token: follower.accessToken });
    assert.equal(postWithComments.data.comments.length, 2);
    assert.ok(postWithComments.data.comments.some((comment) => comment.parent));
    const publicPostComments = await request(baseUrl, `/posts/${created._id}`, { token: stranger.accessToken });
    assert.ok(!publicPostComments.data.comments.some((item) => item._id === rootComment.data.comment._id));
    await request(baseUrl, `/follows/${follower.user._id}/restricted`, { method: 'POST', token: creator.accessToken });

    const forbiddenEdit = await request(baseUrl, `/posts/${created._id}`, {
      method: 'PATCH',
      token: follower.accessToken,
      body: { caption: 'Not yours' }
    });
    assert.equal(forbiddenEdit.response.status, 403);
    const edit = await request(baseUrl, `/posts/${created._id}`, {
      method: 'PATCH',
      token: creator.accessToken,
      body: {
        caption: 'Updated carousel',
        tags: '#updated',
        location: 'New place',
        taggedUsers: `@${follower.user.username}`,
        hideLikeCounts: true,
        commentsEnabled: false
      }
    });
    assert.equal(edit.response.status, 200);
    assert.equal(edit.data.post.caption, 'Updated carousel');
    assert.deepEqual(edit.data.post.tags, ['updated']);
    assert.equal(edit.data.post.commentsEnabled, false);
    const blockedComment = await request(baseUrl, `/posts/${created._id}/comments`, {
      method: 'POST',
      token: follower.accessToken,
      body: { text: 'Comments are closed' }
    });
    assert.equal(blockedComment.response.status, 403);

    await User.findByIdAndUpdate(creator.user._id, { isPrivate: true });
    const privatePostResult = await request(baseUrl, '/posts', {
      method: 'POST',
      token: creator.accessToken,
      body: {
        imageUrl: 'https://images.example.test/private.jpg',
        caption: `private_marker_${suffix}`
      }
    });
    assert.equal(privatePostResult.response.status, 201);
    const privatePostId = privatePostResult.data.post._id;
    assert.equal((await request(baseUrl, `/posts/${privatePostId}`, { token: follower.accessToken })).response.status, 200);
    assert.equal((await request(baseUrl, `/posts/${privatePostId}`, { token: stranger.accessToken })).response.status, 404);
    assert.ok(!(await request(baseUrl, '/posts/feed', { token: stranger.accessToken })).data.posts.some((post) => post._id === privatePostId));
    assert.ok(!(await request(baseUrl, '/posts/explore', { token: stranger.accessToken })).data.posts.some((post) => post._id === privatePostId));
    assert.ok(!(await request(baseUrl, `/users/search?q=private_marker_${suffix}`, { token: stranger.accessToken })).data.posts.some((post) => post._id === privatePostId));

    const privateReel = await request(baseUrl, '/posts', {
      method: 'POST',
      token: creator.accessToken,
      body: { imageUrl: 'https://videos.example.test/private.mp4', mediaType: 'reel', caption: 'Private reel' }
    });
    assert.equal(privateReel.response.status, 201);
    const strangerReels = await request(baseUrl, '/posts/reels', { token: stranger.accessToken });
    const followerReels = await request(baseUrl, '/posts/reels', { token: follower.accessToken });
    assert.ok(!strangerReels.data.posts.some((post) => post._id === privateReel.data.post._id));
    assert.ok(followerReels.data.posts.some((post) => post._id === privateReel.data.post._id));
    const searchReels = await request(baseUrl, '/users/search?q=Private%20reel', { token: follower.accessToken });
    assert.ok(searchReels.data.reels.some((post) => post._id === privateReel.data.post._id));

    const savedPrivate = await request(baseUrl, `/posts/${privatePostId}/save`, { method: 'POST', token: follower.accessToken });
    assert.equal(savedPrivate.data.saved, true);
    await request(baseUrl, `/follows/${creator.user._id}`, { method: 'POST', token: follower.accessToken });
    assert.ok(!(await request(baseUrl, '/posts/saved', { token: follower.accessToken })).data.posts.some((post) => post._id === privatePostId));
    assert.equal((await request(baseUrl, `/posts/${privatePostId}`, { token: follower.accessToken })).response.status, 404);
    assert.equal((await request(baseUrl, `/posts/${privatePostId}/like`, { method: 'POST', token: follower.accessToken })).response.status, 404);

    const draftResult = await request(baseUrl, '/posts', {
      method: 'POST',
      token: creator.accessToken,
      body: { imageUrl: 'https://images.example.test/draft.jpg', caption: 'Unfinished moment', draft: true }
    });
    assert.equal(draftResult.response.status, 201);
    const draftId = draftResult.data.post._id;
    assert.ok((await request(baseUrl, '/posts/drafts', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/drafts', { token: follower.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/feed', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.equal((await request(baseUrl, `/posts/${draftId}`, { token: creator.accessToken })).response.status, 404);

    const publishedDraft = await request(baseUrl, `/posts/${draftId}`, {
      method: 'PATCH',
      token: creator.accessToken,
      body: { caption: 'Published moment', draft: false }
    });
    assert.equal(publishedDraft.response.status, 200);
    assert.equal(publishedDraft.data.post.draft, false);
    assert.ok((await request(baseUrl, '/posts/feed', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/drafts', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));

    await request(baseUrl, `/posts/${draftId}/save`, { method: 'POST', token: creator.accessToken });
    const archivedDraft = await request(baseUrl, `/posts/${draftId}`, {
      method: 'PATCH',
      token: creator.accessToken,
      body: { caption: 'Published moment', archived: true }
    });
    assert.equal(archivedDraft.response.status, 200);
    assert.equal(archivedDraft.data.post.archived, true);
    assert.ok((await request(baseUrl, '/posts/archived', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/feed', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/user/' + creator.user._id, { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok(!(await request(baseUrl, '/posts/saved', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.equal((await request(baseUrl, `/posts/${draftId}`, { token: creator.accessToken })).response.status, 404);

    const restoredPost = await request(baseUrl, `/posts/${draftId}`, {
      method: 'PATCH',
      token: creator.accessToken,
      body: { caption: 'Published moment', archived: false }
    });
    assert.equal(restoredPost.response.status, 200);
    assert.equal(restoredPost.data.post.archived, false);
    assert.ok(!(await request(baseUrl, '/posts/archived', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));
    assert.ok((await request(baseUrl, '/posts/saved', { token: creator.accessToken })).data.posts.some((post) => post._id === draftId));

    const pinCandidates = await Promise.all(Array.from({ length: 4 }, async (_value, index) => {
      const result = await request(baseUrl, '/posts', {
        method: 'POST',
        token: creator.accessToken,
        body: { imageUrl: `https://images.example.test/pin-${index}.jpg`, caption: `Pin candidate ${index}` }
      });
      assert.equal(result.response.status, 201);
      return result.data.post._id;
    }));
    for (const postId of pinCandidates.slice(0, 3)) {
      assert.equal((await request(baseUrl, `/posts/${postId}/pin`, { method: 'POST', token: creator.accessToken })).data.pinned, true);
    }
    const fourthPin = await request(baseUrl, `/posts/${pinCandidates[3]}/pin`, { method: 'POST', token: creator.accessToken });
    assert.equal(fourthPin.response.status, 409);

    const forbiddenDelete = await request(baseUrl, `/posts/${created._id}`, { method: 'DELETE', token: follower.accessToken });
    assert.equal(forbiddenDelete.response.status, 403);
    const deleted = await request(baseUrl, `/posts/${created._id}`, { method: 'DELETE', token: creator.accessToken });
    assert.equal(deleted.response.status, 200);
    assert.equal(await Post.exists({ _id: created._id }), null);
    assert.equal(await Comment.countDocuments({ post: created._id }), 0);
  } finally {
    try {
      if (connected) await mongoose.connection.dropDatabase();
    } finally {
      try {
        for (const uploadedFile of uploadedFiles) {
          try {
            await unlink(uploadedFile);
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
          }
        }
      } finally {
        if (server) {
          server.closeAllConnections();
          server.close();
        }
        if (connected) await mongoose.disconnect();
      }
    }
  }
});
