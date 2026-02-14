import { Telegraf } from 'telegraf';
import { BotContext, requireAuth, requireOwner, requireAdminOrOwner, strictAccessControl } from './middleware';
import { AuthService } from '../services/authService';
import { BudgetService } from '../services/budgetService';
import { FileService } from '../services/fileService';
import { VoiceService } from '../services/voiceService';
import { GroupRepository } from '../database/repositories/groupRepository';
import { LLMProvider } from '../types';
import { logger } from '../utils/logger';

const authService = new AuthService();
const budgetService = new BudgetService();
const fileService = new FileService();
const voiceService = new VoiceService();
const groupRepo = new GroupRepository();

export function registerHandlers(bot: Telegraf<BotContext>, llmProvider: LLMProvider): void {
  bot.command('login', async (ctx) => {
    const args = ctx.message.text.split(' ').slice(1);
    
    if (args.length !== 2) {
      await ctx.reply('Usage: /login <username> <password>');
      return;
    }

    const [username, password] = args;
    const chatId = ctx.chat.id.toString();

    const result = await authService.login(username, password, chatId);

    await ctx.reply(result.message);
  });

  bot.command('sudo', requireAuth, requireOwner, async (ctx) => {
    const args = ctx.message.text.split(' ').slice(1);
    
    if (args.length !== 1) {
      await ctx.reply('Usage: /sudo <username>');
      return;
    }

    const [username] = args;
    const result = await authService.promoteUser(username, 'admin');

    await ctx.reply(result.message);
  });

  bot.command('auth', requireAuth, requireOwner, async (ctx) => {
    const args = ctx.message.text.split(' ').slice(1);
    
    if (args.length !== 1) {
      await ctx.reply('Usage: /auth <chat_id>');
      return;
    }

    const [chatId] = args;

    try {
      await groupRepo.authorize(chatId, ctx.user!.id);
      await ctx.reply(`Group ${chatId} authorized successfully`);
    } catch (error) {
      logger.error({ error, chatId }, 'Group authorization error');
      await ctx.reply('Failed to authorize group');
    }
  });

  bot.command('models', requireAuth, requireAdminOrOwner, async (ctx) => {
    const defaultModel = process.env.LLM_DEFAULT_MODEL || 'gpt-3.5-turbo';
    await ctx.reply(`Current model: ${defaultModel}\n\nTo change models, update the LLM_DEFAULT_MODEL environment variable.`);
  });

  bot.command('usage', requireAuth, requireAdminOrOwner, async (ctx) => {
    const stats = await budgetService.getUserStats(ctx.user!.id);
    const budget = await budgetService.checkBudget();

    const message = `📊 Usage Statistics

Your Stats:
- Total Requests: ${stats.totalRequests}
- Total Input: ${stats.totalInputSize} chars
- Total Output: ${stats.totalOutputSize} chars
- Avg Duration: ${stats.avgDuration.toFixed(2)}ms

System Budget:
- Current Month: ${budget.currentMonthUsage} chars
- Limit: ${budget.limit} chars
- Status: ${budget.exceeded ? '⚠️ EXCEEDED' : '✅ OK'}`;

    await ctx.reply(message);
  });

  bot.command('budget', requireAuth, requireOwner, async (ctx) => {
    const args = ctx.message.text.split(' ').slice(1);
    
    if (args.length !== 1) {
      const budget = await budgetService.checkBudget();
      await ctx.reply(`Current monthly budget limit: ${budget.limit} chars\n\nUsage: /budget <amount>`);
      return;
    }

    await ctx.reply('Budget limit is configured via MONTHLY_BUDGET_LIMIT environment variable');
  });

  bot.command('status', requireAuth, requireAdminOrOwner, async (ctx) => {
    const budget = await budgetService.checkBudget();
    const status = budget.exceeded ? '🔴 Budget Exceeded' : '🟢 Operational';

    await ctx.reply(`System Status: ${status}\n\nBudget: ${budget.currentMonthUsage}/${budget.limit} chars`);
  });

  bot.on('text', requireAuth, strictAccessControl, async (ctx) => {
    const text = ctx.message.text;

    if (text.startsWith('/')) {
      return;
    }

    const budget = await budgetService.checkBudget();
    
    if (budget.exceeded) {
      await ctx.reply('⚠️ Monthly budget limit exceeded. AI responses are temporarily disabled.');
      return;
    }

    try {
      const response = await llmProvider.generateResponse({
        prompt: text,
        systemPrompt: 'You are a helpful AI assistant.',
      });

      await budgetService.logUsage(
        ctx.user!.id,
        response.modelUsed,
        response.inputSize,
        response.outputSize,
        response.durationMs
      );

      await ctx.reply(response.text);
    } catch (error) {
      logger.error({ error, userId: ctx.user!.id }, 'AI response error');
      await ctx.reply('An error occurred while generating a response.');
    }
  });

  bot.on('document', requireAuth, strictAccessControl, async (ctx) => {
    const document = ctx.message.document;

    if (!document) {
      return;
    }

    if (document.file_size && document.file_size > 10 * 1024 * 1024) {
      await ctx.reply('File size exceeds 10MB limit');
      return;
    }

    if (!fileService.validateMimeType(document.mime_type || '')) {
      await ctx.reply('Unsupported file type. Allowed: txt, pdf, docx');
      return;
    }

    const budget = await budgetService.checkBudget();
    
    if (budget.exceeded) {
      await ctx.reply('⚠️ Monthly budget limit exceeded. AI responses are temporarily disabled.');
      return;
    }

    try {
      await ctx.reply('Processing file...');

      const fileLink = await ctx.telegram.getFileLink(document.file_id);
      const buffer = await fileService.downloadFile(fileLink.href, ctx.botInfo.token);
      const text = await fileService.extractText(buffer, document.mime_type || '');

      const response = await llmProvider.generateResponse({
        prompt: `Please analyze this document:\n\n${text.substring(0, 10000)}`,
        systemPrompt: 'You are a helpful AI assistant that analyzes documents.',
      });

      await budgetService.logUsage(
        ctx.user!.id,
        response.modelUsed,
        response.inputSize,
        response.outputSize,
        response.durationMs
      );

      await ctx.reply(response.text);
    } catch (error) {
      logger.error({ error, userId: ctx.user!.id }, 'File processing error');
      await ctx.reply('An error occurred while processing the file.');
    }
  });

  bot.on('voice', requireAuth, strictAccessControl, async (ctx) => {
    const voice = ctx.message.voice;

    if (!voice) {
      return;
    }

    const budget = await budgetService.checkBudget();
    
    if (budget.exceeded) {
      await ctx.reply('⚠️ Monthly budget limit exceeded. AI responses are temporarily disabled.');
      return;
    }

    let oggPath: string | null = null;
    let wavPath: string | null = null;

    try {
      await ctx.reply('Processing voice message...');

      const fileLink = await ctx.telegram.getFileLink(voice.file_id);
      const buffer = await fileService.downloadFile(fileLink.href, ctx.botInfo.token);
      
      oggPath = await fileService.saveTempFile(buffer, '.ogg');
      wavPath = await voiceService.convertOggToWav(oggPath);
      
      const transcript = await voiceService.transcribeAudio(wavPath);

      const response = await llmProvider.generateResponse({
        prompt: transcript,
        systemPrompt: 'You are a helpful AI assistant responding to voice messages.',
      });

      await budgetService.logUsage(
        ctx.user!.id,
        response.modelUsed,
        response.inputSize,
        response.outputSize,
        response.durationMs
      );

      await ctx.reply(`Transcript: ${transcript}\n\nResponse: ${response.text}`);
    } catch (error) {
      logger.error({ error, userId: ctx.user!.id }, 'Voice processing error');
      await ctx.reply('An error occurred while processing the voice message.');
    } finally {
      if (oggPath) await voiceService.deleteTempFile(oggPath);
      if (wavPath) await voiceService.deleteTempFile(wavPath);
    }
  });
}
