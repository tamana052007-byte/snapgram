import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDB from '../config/db.js';
import User from '../models/User.js';

process.env.NODE_ENV = 'development';
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

const { default: app } = await import('../app.js');

const request = async (baseUrl, path, { method = 'GET', body, token, cookie } = {}) => {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const data = response.status === 204 ? null : await response.json();
  return { response, data, setCookie: response.headers.get('set-cookie') };
};

const refreshCookie = (setCookie) => setCookie?.split(';', 1)[0] || '';

test('registration, login, reset, and session revocation work for separate accounts', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const usernameA = `auth_${suffix}a`;
  const usernameB = `auth_${suffix}b`;
  const emailA = `${usernameA}@example.invalid`;
  const emailB = `${usernameB}@example.invalid`;
  const password = 'test-password-123';
  const testDatabase = `snapgram_auth_${suffix}`;
  let server;
  let connected = false;

  try {
    await connectDB({ dbName: testDatabase });
    connected = true;
    await User.init();
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const invalid = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { username: 'x', name: 'Test', email: 'bad', password: 'short' }
    });
    assert.equal(invalid.response.status, 400, JSON.stringify(invalid.data));

    const registeredA = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { username: usernameA.toUpperCase(), name: 'Account A', email: emailA.toUpperCase(), password }
    });
    assert.equal(registeredA.response.status, 201, JSON.stringify(registeredA.data));
    assert.equal(registeredA.data.user.username, usernameA);
    assert.equal('sessionVersion' in registeredA.data.user, false);
    const hashedUser = await User.findById(registeredA.data.user._id).select('+password');
    assert.notEqual(hashedUser.password, password);
    assert.equal(await bcrypt.compare(password, hashedUser.password), true);

    const registeredB = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { username: usernameB, name: 'Account B', email: emailB, password }
    });
    assert.equal(registeredB.response.status, 201, JSON.stringify(registeredB.data));

    const available = await request(baseUrl, `/auth/username-available?username=${encodeURIComponent(usernameA.toUpperCase())}`);
    assert.equal(available.response.status, 200);
    assert.equal(available.data.available, false);

    const duplicate = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { username: usernameA, name: 'Duplicate', email: `different-${emailA}`, password }
    });
    assert.equal(duplicate.response.status, 409);
    const duplicateEmail = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: { username: `${usernameA}_email`, name: 'Duplicate email', email: emailA, password }
    });
    assert.equal(duplicateEmail.response.status, 409);

    const loginA = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: emailA, password }
    });
    assert.equal(loginA.response.status, 200, JSON.stringify(loginA.data));
    let tokenA = loginA.data.accessToken;
    let cookieA = refreshCookie(loginA.setCookie);
    assert.match(loginA.setCookie, /HttpOnly/i);
    assert.match(loginA.setCookie, /SameSite=Strict/i);
    assert.match(loginA.setCookie, /Path=\/api\/auth/i);

    const refreshedA = await request(baseUrl, '/auth/refresh', {
      method: 'POST',
      cookie: cookieA
    });
    assert.equal(refreshedA.response.status, 200, JSON.stringify(refreshedA.data));
    assert.equal((await request(baseUrl, '/auth/me', { token: tokenA })).response.status, 401);
    tokenA = refreshedA.data.accessToken;
    cookieA = refreshCookie(refreshedA.setCookie);
    assert.equal((await request(baseUrl, '/auth/me', { token: tokenA })).response.status, 200);

    const loginB = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: usernameB, password }
    });
    assert.equal(loginB.response.status, 200, JSON.stringify(loginB.data));
    assert.equal(loginB.data.user.username, usernameB);

    const authenticated = await request(baseUrl, '/auth/me', { token: tokenA });
    assert.equal(authenticated.response.status, 200);
    assert.equal(authenticated.data.user.username, usernameA);

    const forgot = await request(baseUrl, '/auth/forgot-password', {
      method: 'POST',
      body: { email: emailA }
    });
    assert.equal(forgot.response.status, 202);
    const resetToken = new URL(forgot.data.developmentResetUrl).pathname.split('/').at(-1);
    assert.match(resetToken, /^[a-f0-9]{64}$/);

    const nextPassword = 'another-test-password-456';
    const reset = await request(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, password: nextPassword }
    });
    assert.equal(reset.response.status, 200);
    assert.equal((await request(baseUrl, '/auth/me', { token: tokenA })).response.status, 401);
    assert.equal((await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: emailA, password }
    })).response.status, 401);
    assert.equal((await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: usernameA, password: nextPassword }
    })).response.status, 200);

    const reloginA = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: emailA, password: nextPassword }
    });
    const loggedOut = await request(baseUrl, '/auth/logout', {
      method: 'POST',
      cookie: refreshCookie(reloginA.setCookie)
    });
    assert.equal(loggedOut.response.status, 200);
    assert.equal((await request(baseUrl, '/auth/me', { token: reloginA.data.accessToken })).response.status, 401);
    assert.equal((await request(baseUrl, '/auth/refresh', {
      method: 'POST',
      cookie: refreshCookie(reloginA.setCookie)
    })).response.status, 401);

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
