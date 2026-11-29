import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';

try {
  await connectDB();
  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log(`Database check passed: ${mongoose.connection.name}`);
  console.log(`Collections: ${collections.length}`);
  await mongoose.disconnect();
  process.exit(0);
} catch (error) {
  console.error(`Database check failed: ${error.message}`);
  await mongoose.disconnect();
  process.exit(1);
}
