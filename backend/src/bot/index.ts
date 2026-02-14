import { Telegraf } from 'telegraf';
import { BotContext, authMiddleware, groupAuthMiddleware, errorHandler } from './middleware';
import { registerHandlers } from './handlers';
import { LLMProvider } from '../types';
import { logger } from '../utils/logger';
import { config } from '../config';

export function createBot(llmProvider: LLMProvider): Telegraf<BotContext> {
  const bot = new Telegraf<BotContext>(config.botToken);

  bot.use(errorHandler);
  bot.use(authMiddleware);
  bot.use(groupAuthMiddleware);

  registerHandlers(bot, llmProvider);

  bot.catch((error, ctx) => {
    logger.error({ error, chatId: ctx.chat?.id }, 'Unhandled bot error');
  });

  return bot;
}
