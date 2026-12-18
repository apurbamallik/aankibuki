import { Redis } from 'ioredis';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

let mongoConnected = false;
let redisClient: Redis | null = null;
let redisConnected = false;

export async function connectDatabases(skipMongo = false): Promise<{
  mongo: boolean;
  redis: boolean;
}> {
  if (!skipMongo && env.mongodbUri && !mongoConnected) {
    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 4000,
      });
      mongoConnected = true;
      console.log('[DB] Connected to MongoDB');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[DB] MongoDB unavailable (${msg}); using local persistent JSON store fallback.`);
      mongoConnected = false;
    }
  }

  if (!skipMongo && env.redisUrl && !redisConnected) {
    try {
      const client = new Redis(env.redisUrl, {
        lazyConnect: true,
        connectTimeout: 3000,
        maxRetriesPerRequest: 1,
      });
      client.on('error', (err: Error) => {
        console.warn('[Redis] Client error:', err.message);
      });
      await client.connect();
      redisClient = client;
      redisConnected = true;
      console.log('[Redis] Connected for room/cache scaling');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Redis] Unavailable (${msg}); running single-node memory cache.`);
      redisClient = null;
      redisConnected = false;
    }
  }

  return { mongo: mongoConnected, redis: redisConnected };
}

export function isMongoReady(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export function isRedisReady(): boolean {
  return redisConnected && redisClient !== null;
}

export function getRedisClient(): Redis | null {
  return redisClient;
}

export async function disconnectDatabases(): Promise<void> {
  if (redisClient && redisConnected) {
    try {
      await redisClient.quit();
    } catch {
      // ignore disconnect noise
    }
    redisClient = null;
    redisConnected = false;
  }
  if (mongoConnected) {
    try {
      await mongoose.disconnect();
    } catch {
      // ignore disconnect noise
    }
    mongoConnected = false;
  }
}
