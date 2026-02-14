import { createClient } from 'redis';
import { config } from '../config';
import { logger } from '../utils/logger';

export type RedisClient = ReturnType<typeof createClient>;

let redisClient: RedisClient | null = null;

export async function getRedisClient(): Promise<RedisClient> {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  redisClient = createClient({
    url: config.redisUrl,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          logger.error('Redis reconnection failed after 10 attempts');
          return new Error('Redis reconnection failed');
        }
        return Math.min(retries * 100, 3000);
      },
    },
  });

  redisClient.on('error', (err) => {
    logger.error({ err }, 'Redis client error');
  });

  redisClient.on('connect', () => {
    logger.info('Redis client connected');
  });

  redisClient.on('reconnecting', () => {
    logger.info('Redis client reconnecting');
  });

  await redisClient.connect();
  return redisClient;
}

export async function testRedisConnection(): Promise<boolean> {
  try {
    const client = await getRedisClient();
    await client.ping();
    return true;
  } catch (error) {
    logger.error({ error }, 'Redis connection test failed');
    return false;
  }
}

export async function closeRedisConnection(): Promise<void> {
  try {
    if (redisClient && redisClient.isOpen) {
      await redisClient.quit();
      logger.info('Redis connection closed');
    }
  } catch (error) {
    logger.error({ error }, 'Error closing Redis connection');
  }
}

export async function setWithExpiry(
  key: string,
  value: string,
  expirySeconds: number
): Promise<void> {
  try {
    const client = await getRedisClient();
    await client.setEx(key, expirySeconds, value);
  } catch (error) {
    logger.error({ error, key }, 'Error setting Redis key with expiry');
    throw error;
  }
}

export async function get(key: string): Promise<string | null> {
  try {
    const client = await getRedisClient();
    return await client.get(key);
  } catch (error) {
    logger.error({ error, key }, 'Error getting Redis key');
    throw error;
  }
}

export async function del(key: string): Promise<void> {
  try {
    const client = await getRedisClient();
    await client.del(key);
  } catch (error) {
    logger.error({ error, key }, 'Error deleting Redis key');
    throw error;
  }
}
