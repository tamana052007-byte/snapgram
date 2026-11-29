import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeEmail, normalizeUsername, validateEmail, validatePassword, validateUsername } from '../utils/authValidation.js';

test('normalizes and validates usernames consistently', () => {
  assert.equal(normalizeUsername('  Maya.Frames  '), 'maya.frames');
  assert.equal(validateUsername('maya.frames'), '');
  assert.match(validateUsername('ma'), /3 and 30/);
  assert.match(validateUsername('not valid'), /letters, numbers/);
});

test('normalizes email and rejects malformed addresses', () => {
  assert.equal(normalizeEmail('  MAYA@example.com  '), 'maya@example.com');
  assert.equal(validateEmail('maya@example.com'), '');
  assert.match(validateEmail('not-an-email'), /valid email/);
});

test('enforces password length and bcrypt byte limits', () => {
  assert.equal(validatePassword('correct horse battery'), '');
  assert.match(validatePassword('short'), /at least 8/);
  assert.match(validatePassword('😀'.repeat(19)), /72 bytes or fewer/);
});
