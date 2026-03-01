import Redis from 'ioredis';
import { config } from './index';

let redisClient: Redis | null = null;
let redisAvailable = false;
let connectionAttempted = false;

export function isRedisAvailable(): boolean {
  return redisAvailable;
}

export function getRedisClient(): Redis | null {
  if (!connectionAttempted) {
    connectionAttempted = true;
    
    // Skip Redis if no URL provided or explicitly disabled
    if (!config.redisUrl || config.redisUrl === 'redis://localhost:6379' && config.env === 'production') {
      console.log('Redis not configured, running without Redis');
      return null;
    }

    try {
      redisClient = new Redis(config.redisUrl, {
        maxRetriesPerRequest: null, // Required for BullMQ
        enableReadyCheck: false,
        connectTimeout: 5000, // Fail faster on Railway when Redis is unavailable
        retryStrategy: (times) => {
          if (times > 3) {
            console.error('Redis connection failed after 3 attempts, disabling Redis');
            redisAvailable = false;
            return null; // Stop retrying
          }
          return Math.min(times * 200, 2000);
        },
        reconnectOnError: (err) => {
          console.error('Redis reconnect error:', err.message);
          return false; // Don't reconnect on errors
        },
      });

      redisClient.on('error', (err) => {
        console.error('Redis error:', err.message);
        redisAvailable = false;
      });

      redisClient.on('connect', () => {
        console.log('Connected to Redis');
        redisAvailable = true;
      });

      redisClient.on('close', () => {
        console.log('Redis connection closed');
        redisAvailable = false;
      });
    } catch (err) {
      console.error('Failed to create Redis client:', err);
      redisClient = null;
      redisAvailable = false;
    }
  }

  return redisClient;
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch (err) {
      console.error('Error disconnecting Redis:', err);
    }
    redisClient = null;
    redisAvailable = false;
    console.log('Disconnected from Redis');
  }
}
