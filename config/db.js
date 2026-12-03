import mongoose from 'mongoose';

let isMongoConnected = false;
let connectionPromise = null;

/**
 * Connect to MongoDB via Mongoose when MONGODB_URI is provided.
 * Caches the connection promise so serverless invocations reuse existing connections
 * without race conditions.
 */
export async function connectDatabase() {
  if (isMongoConnected && mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    isMongoConnected = false;
    console.info('[DB] MONGODB_URI not set. Using local JSON file store for preview.');
    return false;
  }

  connectionPromise = (async () => {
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
      connectionPromise = null;
      console.info('[DB] MongoDB connection failed, falling back to local store:', error.message);
      return false;
    }
  })();

  return connectionPromise;
}

export function isDatabaseConnected() {
  return isMongoConnected && mongoose.connection.readyState === 1;
}
