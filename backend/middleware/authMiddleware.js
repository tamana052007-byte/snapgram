import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const protect = asyncHandler(async (req, res, next) => {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Access token is invalid or expired' });
  }
  const user = await User.findById(payload.sub).select('-password -refreshTokenHash +sessionVersion');
  if (!user) return res.status(401).json({ message: 'Account no longer exists' });
  if ((payload.sessionVersion ?? 0) !== (user.sessionVersion || 0) || user.accountStatus !== 'active') {
    return res.status(401).json({ message: 'Session is no longer active' });
  }
  req.user = user;
  next();
});

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
  next();
};
