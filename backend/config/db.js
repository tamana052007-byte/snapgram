import mongoose from 'mongoose';

export default async function connectDB(options = {}) {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    family: 4,
    ...options
  });
  console.log('MongoDB connected');
}
