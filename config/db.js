import mongoose from 'mongoose';

let isMongoConnected = false;

/**
 * Connect to MongoDB via Mongoose when MONGODB_URI is provided.
 * If MONGODB_URI is omitted (e.g., local preview before DB setup), the storage
 * adapter transparently uses local JSON persistence so the app stays functional.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    isMongoConnected = false;
    console.info('[DB] MONGODB_URI not set. Using local JSON file store for preview.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    isMongoConnected = true;
    console.info(`[DB] Connected to MongoDB (${mongoose.connection.host})`);
    return true;
  } catch (error) {
    isMongoConnected = false;
    console.error('[DB] MongoDB connection failed, falling back to local store:', error.message);
    return false;
  }
}

export function isDatabaseConnected() {
  return isMongoConnected && mongoose.connection.readyState === 1;
}
