import assert from 'node:assert/strict';
import test from 'node:test';
import { presentPublicHighlight, presentPublicStory } from '../utils/storyPresentation.js';

const storyWithPrivateDetails = () => ({
  caption: 'Private caption',
  tags: ['private-tag'],
  musicTitle: 'Private track title',
  musicLyrics: 'Private lyrics',
  musicUrl: 'https://example.test/track.mp3',
  hiddenFrom: ['private-account-id'],
  views: [{ user: 'viewer-id' }],
  reactions: [{ user: 'viewer-id', emoji: '❤️' }],
  author: { _id: 'author-id', username: 'maker', closeFriends: ['friend-id'], hiddenStoryFrom: ['hidden-id'] },
  poll: {
    question: 'Choose one',
    options: ['A', 'B'],
    votes: [{ user: 'viewer-id', option: 1 }]
  },
  stickers: [
    { text: '✨', x: 50, y: 50 },
    { text: 'Public text', x: 40, y: 60 },
    { text: 'Private note', x: 30, y: 70, privateOnly: true }
  ]
});

test('public story presentation keeps public text but removes private story data', () => {
  const story = presentPublicStory(storyWithPrivateDetails(), 'viewer-id');

  assert.equal('caption' in story, false);
  assert.equal('tags' in story, false);
  assert.equal('musicTitle' in story, false);
  assert.equal('musicLyrics' in story, false);
  assert.equal(story.musicUrl, 'https://example.test/track.mp3');
  assert.deepEqual(story.stickers.map(({ text }) => text), ['✨', 'Public text']);
  assert.equal('hiddenFrom' in story, false);
  assert.equal('views' in story, false);
  assert.deepEqual(story.author, { _id: 'author-id', username: 'maker' });
  assert.deepEqual(story.poll, {
    question: 'Choose one',
    options: ['A', 'B'],
    voteCounts: [0, 1],
    myVote: 1
  });
  assert.deepEqual(story.reactionCounts, { '❤️': 1 });
});

test('public highlights apply the same story privacy rules', () => {
  const highlight = presentPublicHighlight({ title: 'Moments', stories: [storyWithPrivateDetails()] });

  assert.equal(highlight.stories[0].caption, undefined);
  assert.equal(highlight.stories[0].musicLyrics, undefined);
  assert.deepEqual(highlight.stories[0].stickers.map(({ text }) => text), ['✨', 'Public text']);
});
