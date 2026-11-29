import jwt from 'jsonwebtoken';

export const createAccessToken = (user) =>
  jwt.sign(
    { sub: user.id, role: user.role, sessionVersion: user.sessionVersion || 0 },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '15m', algorithm: 'HS256' }
  );

export const createRefreshToken = (user) =>
  jwt.sign(
    { sub: user.id, sessionVersion: user.sessionVersion || 0 },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d', algorithm: 'HS256' }
  );

export const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
  path: '/api/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000
};
