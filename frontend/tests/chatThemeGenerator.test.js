import assert from 'node:assert/strict';
import test from 'node:test';
import { generateChatTheme, isGeneratedChatTheme } from '../src/chatThemeGenerator.js';

test('creates a stable custom palette from a free-form prompt', () => {
  const first = generateChatTheme('ocean at sunset');
  const second = generateChatTheme('ocean at sunset');

  assert.deepEqual(first, second);
  assert.equal(first.name, 'Ocean Sunset');
  assert.ok(isGeneratedChatTheme(first));
});

test('uses multiple prompt colors to create a coordinated accent', () => {
  const ocean = generateChatTheme('ocean');
  const sunset = generateChatTheme('ocean at sunset');

  assert.equal(ocean.surface, sunset.surface);
  assert.notEqual(ocean.outgoing, sunset.outgoing);
});

test('accepts a pasted hex color and varies palettes for different color prompts', () => {
  const custom = generateChatTheme('#ff0066 soft');

  assert.ok(isGeneratedChatTheme(custom));
  assert.equal(custom.name, 'Soft');
  assert.notEqual(custom.surface, generateChatTheme('ocean').surface);
  assert.notEqual(generateChatTheme('dream').surface, generateChatTheme('red').surface);
});

test('still creates distinct palettes for prompts without known color words', () => {
  const first = generateChatTheme('quiet morning');
  const second = generateChatTheme('electric afternoon');

  assert.ok(isGeneratedChatTheme(first));
  assert.notEqual(first.surface, second.surface);
});
