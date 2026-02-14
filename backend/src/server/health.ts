import { testDatabaseConnection } from '../database/pool';
import { testRedisConnection } from '../cache/redis';
import { logger } from '../utils/logger';

export interface HealthStatus {
  status: 'ok' | 'error';
  redis: 'connected' | 'disconnected';
  database: 'connected' | 'disconnected';
  provider: 'ready' | 'error';
}

export async function getHealthStatus(): Promise<HealthStatus> {
  try {
    const [dbConnected, redisConnected] = await Promise.all([
      testDatabaseConnection(),
      testRedisConnection(),
    ]);

    const providerStatus = process.env.LLM_API_KEY ? 'ready' : 'error';

    const allHealthy = dbConnected && redisConnected && providerStatus === 'ready';

    return {
      status: allHealthy ? 'ok' : 'error',
      redis: redisConnected ? 'connected' : 'disconnected',
      database: dbConnected ? 'connected' : 'disconnected',
      provider: providerStatus,
    };
  } catch (error) {
    logger.error({ error }, 'Health check error');
    return {
      status: 'error',
      redis: 'disconnected',
      database: 'disconnected',
      provider: 'error',
    };
  }
}
