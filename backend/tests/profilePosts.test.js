import assert from 'node:assert/strict';
import test from 'node:test';
import { withProfileRepostState } from '../controllers/postController.js';

test('marks only posts reposted by the profile owner', () => {
  const posts = withProfileRepostState([
    { _id: 'original', reposts: ['profile-user'] },
    { _id: 'someone-elses-repost', reposts: ['other-user'] },
    { _id: 'unreposted', reposts: [] }
  ], 'profile-user');

  assert.deepEqual(posts.map((post) => post.profileRepost), [true, false, false]);
  assert.deepEqual(posts.map((post) => post._id), ['original', 'someone-elses-repost', 'unreposted']);
});
