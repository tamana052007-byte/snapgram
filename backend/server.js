import 'dotenv/config';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import connectDB from './config/db.js';
import { closeSocketServer, initializeSocketServer } from './services/socketService.js';

const port = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  const server = createServer(app);
  initializeSocketServer(server);
  server.listen(port, () => console.log(`Snapgram API listening on http://localhost:${port}`));
  const shutdown = async (signal) => {
    console.log(`\n${signal} received. Closing Snapgram API...`);
    await closeSocketServer();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
};

start().catch((error) => {
  console.error('Unable to start Snapgram API:', error.message);
  process.exit(1);
});
