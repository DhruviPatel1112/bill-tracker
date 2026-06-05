import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  // Reuse existing connection in serverless warm starts
  if (mongoose.connection.readyState >= 1) return;

  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is not defined');
  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
};
