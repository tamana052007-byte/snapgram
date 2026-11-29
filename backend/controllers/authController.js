import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isEmailDeliveryConfigured, sendPasswordResetEmail } from '../utils/mailer.js';
import { createAccessToken, createRefreshToken, refreshCookieOptions } from '../utils/tokens.js';
import { normalizeEmail, normalizeUsername, validateEmail, validatePassword, validateUsername } from '../utils/authValidation.js';

const passwordResetResponse = 'If an account exists for that email, password reset instructions will arrive shortly.';
const hashResetToken = (token) => createHash('sha256').update(token).digest('hex');

const issueSession = async (user, res) => {
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  const refreshToken = createRefreshToken(user);
  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await user.save();
  res.cookie('refreshToken', refreshToken, refreshCookieOptions);
  return { accessToken: createAccessToken(user), user };
};

export const register = asyncHandler(async (req, res) => {
  const { username, name, email, password } = req.body || {};
  const usernameError = validateUsername(username);
  if (usernameError) return res.status(400).json({ message: usernameError });
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
    return res.status(400).json({ message: 'Name must be between 1 and 60 characters' });
  }
  const emailError = validateEmail(email);
  if (emailError) return res.status(400).json({ message: emailError });
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ message: passwordError });
  const user = await User.create({
    username: normalizeUsername(username), name: name.trim(), email: normalizeEmail(email),
    password: await bcrypt.hash(password, 12)
  });
  res.status(201).json(await issueSession(user, res));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Username or email and password are required' });
  }
  const identifier = email.trim().toLowerCase();
  const userFields = '+password +refreshTokenHash +sessionVersion';
  const user = await User.findOne({ email: identifier }).select(userFields)
    || await User.findOne({ username: identifier }).select(userFields);
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Email, username, or password is incorrect' });
  }
  if (user.accountStatus === 'deleted') return res.status(403).json({ message: 'This account has been deleted' });
  user.accountStatus = 'active';
  res.json(await issueSession(user, res));
});

export const checkUsernameAvailability = asyncHandler(async (req, res) => {
  const username = typeof req.query.username === 'string' ? req.query.username : '';
  const validationError = validateUsername(username);
  if (validationError) return res.status(400).json({ message: validationError });
  const normalized = normalizeUsername(username);
  const exists = await User.exists({ username: normalized });
  res.json({ available: !exists, username: normalized });
});

export const requestPasswordReset = asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const emailError = validateEmail(email);
  if (emailError) return res.status(400).json({ message: emailError });
  const emailDeliveryConfigured = isEmailDeliveryConfigured();
  const developmentMode = process.env.NODE_ENV === 'development';
  if (!emailDeliveryConfigured && !developmentMode) {
    return res.status(503).json({ message: 'Password reset email is not configured. Please contact the Snapgram administrator.' });
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(token);
  const now = new Date();
  const resetUrl = new URL(`/reset-password/${token}`, process.env.CLIENT_ORIGIN || 'http://localhost:5173').toString();
  const user = await User.findOneAndUpdate(
    {
      email: normalizeEmail(email),
      $or: [
        { passwordResetRequestedAt: { $exists: false } },
        { passwordResetRequestedAt: { $lte: new Date(now.getTime() - 60 * 1000) } }
      ]
    },
    {
      $set: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: new Date(now.getTime() + 15 * 60 * 1000),
        passwordResetRequestedAt: now
      }
    },
    { new: true }
  );
  let developmentResetUrl = '';
  if (user) {
    if (!emailDeliveryConfigured) {
      developmentResetUrl = resetUrl;
    } else {
      try {
        await sendPasswordResetEmail(user.email, resetUrl);
      } catch (error) {
        console.error('Password reset email delivery failed:', error.code || error.name);
        if (developmentMode) {
          developmentResetUrl = resetUrl;
        } else {
          await User.updateOne(
            { _id: user._id, passwordResetTokenHash: tokenHash },
            { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
          );
        }
      }
    }
  }

  // Keep reset requests generic outside development to prevent account enumeration.
  res.status(202).json({
    message: passwordResetResponse,
    ...(developmentResetUrl ? { developmentResetUrl } : {})
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
  }
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ message: passwordError });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.findOneAndUpdate(
    { passwordResetTokenHash: hashResetToken(token), passwordResetExpiresAt: { $gt: new Date() } },
    {
      $set: { password: passwordHash },
      $inc: { sessionVersion: 1 },
      $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1, passwordResetRequestedAt: 1, refreshTokenHash: 1 }
    },
    { new: true }
  );
  if (!user) return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });

  res.json({ message: 'Your password has been updated. You can now sign in with your new password.' });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) return res.sendStatus(204);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  } catch {
    res.clearCookie('refreshToken', { ...refreshCookieOptions, maxAge: undefined });
    return res.status(401).json({ message: 'Refresh token is invalid or expired' });
  }
  const user = await User.findById(payload.sub).select('+refreshTokenHash +sessionVersion');
  if (!user || user.accountStatus !== 'active' ||
      (payload.sessionVersion ?? 0) !== (user.sessionVersion || 0) ||
      !user.refreshTokenHash || !(await bcrypt.compare(token, user.refreshTokenHash))) {
    res.clearCookie('refreshToken', { ...refreshCookieOptions, maxAge: undefined });
    return res.status(401).json({ message: 'Refresh token has been revoked' });
  }
  res.json(await issueSession(user, res));
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
    } catch {
      payload = null;
    }
    if (payload) {
      const user = await User.findById(payload.sub).select('+refreshTokenHash +sessionVersion');
      if (user && (payload.sessionVersion ?? 0) === (user.sessionVersion || 0) && user.refreshTokenHash &&
          await bcrypt.compare(token, user.refreshTokenHash)) {
        user.sessionVersion += 1;
        user.refreshTokenHash = undefined;
        await user.save();
      }
    }
  }
  res.clearCookie('refreshToken', { ...refreshCookieOptions, maxAge: undefined });
  res.json({ message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => res.json({ user: req.user }));

export const deactivateAccount = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $set: { accountStatus: req.body?.reactivate ? 'active' : 'deactivated' },
    $inc: { sessionVersion: 1 },
    $unset: { refreshTokenHash: 1 }
  });
  res.clearCookie('refreshToken', { ...refreshCookieOptions, maxAge: undefined });
  res.json({ message: req.body?.reactivate ? 'Account reactivated' : 'Account deactivated' });
});
