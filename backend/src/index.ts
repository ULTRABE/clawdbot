import { config } from './config';
import { logger } from './utils/logger';
import { runMigrations } from './database/migrate';
import { closeDatabaseConnection } from './database/pool';
import { closeRedisConnection } from './cache/redis';
import { createLLMProvider } from './llm/provider';
import { createBot } from './bot';
import { startServer } from './server';

async function main(): Promise<void> {
  logger.info('Starting AI Assistant Platform');

  try {
    logger.info('Running database migrations');
    await runMigrations();

    logger.info('Initializing LLM provider');
    const llmProvider = createLLMProvider();

    logger.info('Starting HTTP server');
    const server = startServer();

    logger.info('Starting Telegram bot');
    const bot = createBot(llmProvider);
    await bot.launch();

    logger.info('AI Assistant Platform started successfully');

    const shutdown = async (signal: string): Promise<void> => {
      logger.info({ signal }, 'Shutdown signal received');

      try {
        logger.info('Stopping Telegram bot');
        bot.stop(signal);

        logger.info('Closing HTTP server');
        server.close();

        logger.info('Closing database connection');
        await closeDatabaseConnection();

        logger.info('Closing Redis connection');
        await closeRedisConnection();

        logger.info('Shutdown complete');
        process.exit(0);
      } catch (error) {
        logger.error({ error }, 'Error during shutdown');
        process.exit(1);
      }
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));

    process.on('unhandledRejection', (reason, promise) => {
      logger.error({ reason, promise }, 'Unhandled promise rejection');
    });

    process.on('uncaughtException', (error) => {
      logger.error({ error }, 'Uncaught exception');
      shutdown('UNCAUGHT_EXCEPTION');
    });
  } catch (error) {
    logger.error({ error }, 'Failed to start application');
    process.exit(1);
  }
}

main();
