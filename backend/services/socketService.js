import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import Follow from '../models/Follow.js';
import Message from '../models/Message.js';
import User from '../models/User.js';

let io;

const userRoom = (userId) => `user:${userId}`;
const presenceRoom = (userId) => `presence:${userId}`;

export const initializeSocketServer = (httpServer) => {
  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  io = new Server(httpServer, {
    cors: { origin: allowedOrigin, credentials: true }
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      const user = await User.findById(payload.sub).select('accountStatus +sessionVersion');
      if (!user || user.accountStatus !== 'active' || (payload.sessionVersion ?? 0) !== (user.sessionVersion || 0)) {
        return next(new Error('Session is no longer active'));
      }
      socket.data.userId = String(user._id);
      next();
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return next(new Error('Access token is invalid or expired'));
      }
      next(error);
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.userId;
    await socket.join(userRoom(userId));
    const sockets = await io.in(userRoom(userId)).fetchSockets();
    if (sockets.length === 1) io.to(presenceRoom(userId)).emit('presence:update', { userId, online: true });

    socket.on('presence:watch', async (requestedIds) => {
      if (!Array.isArray(requestedIds)) return;
      const ids = [...new Set(requestedIds.filter((id) => typeof id === 'string').slice(0, 20))];
      if (!ids.length) return;
      const users = await User.find({ _id: { $in: ids }, showActivityStatus: true }).select('_id');
      const visibleIds = [];
      for (const target of users) {
        const [followsEitherWay, hasConversation] = await Promise.all([
          Follow.exists({
            $or: [
              { follower: userId, following: target._id },
              { follower: target._id, following: userId }
            ]
          }),
          Message.exists({
            group: null,
            $or: [
              { sender: userId, recipient: target._id },
              { sender: target._id, recipient: userId }
            ]
          })
        ]);
        if (followsEitherWay || hasConversation) visibleIds.push(String(target._id));
      }
      for (const id of visibleIds) await socket.join(presenceRoom(id));
      const states = await Promise.all(visibleIds.map(async (id) => ({
        userId: id,
        online: (await io.in(userRoom(id)).fetchSockets()).length > 0
      })));
      socket.emit('presence:state', states);
    });

    socket.on('presence:unwatch', async (requestedIds) => {
      if (!Array.isArray(requestedIds)) return;
      for (const id of requestedIds.filter((value) => typeof value === 'string').slice(0, 20)) {
        await socket.leave(presenceRoom(id));
      }
    });

    socket.on('disconnect', async () => {
      const remainingSockets = await io.in(userRoom(userId)).fetchSockets();
      if (remainingSockets.length === 0) io.to(presenceRoom(userId)).emit('presence:update', { userId, online: false });
    });
  });

  return io;
};

export const emitToUser = (userId, event, payload) => {
  if (io && userId) io.to(userRoom(String(userId))).emit(event, payload);
};

export const closeSocketServer = async () => {
  if (!io) return;
  const server = io;
  io = undefined;
  await new Promise((resolve) => server.close(resolve));
};
