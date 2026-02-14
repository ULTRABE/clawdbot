import { Context, MiddlewareFn } from 'telegraf';
import { AuthService } from '../services/authService';
import { GroupRepository } from '../database/repositories/groupRepository';
import { User, UserRole } from '../types';
import { logger } from '../utils/logger';

export interface BotContext extends Context {
  user?: User;
  isAuthorized: boolean;
}

const authService = new AuthService();
const groupRepo = new GroupRepository();

export const authMiddleware: MiddlewareFn<BotContext> = async (ctx, next) => {
  const chatId = ctx.chat?.id.toString();
  
  if (!chatId) {
    return;
  }

  const user = await authService.validateSession(chatId);
  
  if (user) {
    ctx.user = user;
    ctx.isAuthorized = true;
  } else {
    ctx.isAuthorized = false;
  }

  return next();
};

export const requireAuth: MiddlewareFn<BotContext> = async (ctx, next) => {
  if (!ctx.isAuthorized || !ctx.user) {
    return;
  }
  return next();
};

export const requireRole = (...allowedRoles: UserRole[]): MiddlewareFn<BotContext> => {
  return async (ctx, next) => {
    if (!ctx.user) {
      return;
    }

    if (!allowedRoles.includes(ctx.user.role)) {
      return;
    }

    return next();
  };
};

export const requireOwner: MiddlewareFn<BotContext> = requireRole('owner');

export const requireAdminOrOwner: MiddlewareFn<BotContext> = requireRole('owner', 'admin');

export const groupAuthMiddleware: MiddlewareFn<BotContext> = async (ctx, next) => {
  const chatId = ctx.chat?.id.toString();
  const chatType = ctx.chat?.type;

  if (!chatId) {
    return;
  }

  if (chatType === 'private') {
    return next();
  }

  const isAuthorized = await groupRepo.isAuthorized(chatId);
  
  if (!isAuthorized) {
    return;
  }

  return next();
};

export const strictAccessControl: MiddlewareFn<BotContext> = async (ctx, next) => {
  if (!ctx.user) {
    return;
  }

  if (ctx.user.role !== 'owner' && ctx.user.role !== 'admin') {
    logger.debug(
      { userId: ctx.user.id, role: ctx.user.role, chatId: ctx.chat?.id },
      'Access denied: user role not permitted'
    );
    return;
  }

  return next();
};

export const errorHandler: MiddlewareFn<BotContext> = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    logger.error({ error, chatId: ctx.chat?.id }, 'Bot error handler caught error');
    
    if (ctx.user && (ctx.user.role === 'owner' || ctx.user.role === 'admin')) {
      await ctx.reply('An error occurred while processing your request. Please try again.');
    }
  }
};
