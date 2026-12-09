import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connect to MongoDB Atlas using Mongoose.
 * In development before .env is configured, skips connection with a warning
 * so the Phase 0 health check can still run.
 */
export async function connectDB() {
  if (!env.mongodbUri) {
    if (env.isProduction) {
      throw new Error('MONGODB_URI must be set in production');
    }
    mongoose.set('bufferCommands', false);
    console.warn(
      '[db] MONGODB_URI is not set. Skipping MongoDB connection until configured in server/.env.'
    );
    return;
  }

  await mongoose.connect(env.mongodbUri);
  console.log('[db] Connected to MongoDB');
}

/**
 * Return a human-readable connection state string for health checks.
 */
export function getDbStatus() {
  if (!env.mongodbUri) {
    return 'not_configured';
  }
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
}
