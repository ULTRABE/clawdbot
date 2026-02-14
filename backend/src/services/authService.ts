import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { UserRepository } from '../database/repositories/userRepository';
import { SessionRepository } from '../database/repositories/sessionRepository';
import { JWTPayload, User, UserRole } from '../types';
import { logger } from '../utils/logger';
import { setWithExpiry, get, del } from '../cache/redis';

const SALT_ROUNDS = 12;
const SESSION_EXPIRY_DAYS = 30;
const SESSION_EXPIRY_SECONDS = SESSION_EXPIRY_DAYS * 24 * 60 * 60;

export class AuthService {
  private userRepo: UserRepository;
  private sessionRepo: SessionRepository;

  constructor() {
    this.userRepo = new UserRepository();
    this.sessionRepo = new SessionRepository();
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, config.jwtSecret, {
      expiresIn: `${SESSION_EXPIRY_DAYS}d`,
    });
  }

  verifyToken(token: string): JWTPayload | null {
    try {
      return jwt.verify(token, config.jwtSecret) as JWTPayload;
    } catch (error) {
      logger.debug({ error }, 'Token verification failed');
      return null;
    }
  }

  async login(username: string, password: string, chatId: string): Promise<{
    success: boolean;
    token?: string;
    user?: User;
    message: string;
  }> {
    try {
      const userCount = await this.userRepo.count();
      
      if (userCount === 0) {
        if (username !== config.adminUsername || password !== config.adminPassword) {
          return {
            success: false,
            message: 'Invalid credentials for initial owner setup',
          };
        }

        const passwordHash = await this.hashPassword(password);
        const user = await this.userRepo.create(username, passwordHash, chatId, 'owner');
        
        const payload: JWTPayload = {
          userId: user.id,
          chatId: user.chat_id,
          role: user.role,
        };
        
        const token = this.generateToken(payload);
        const expiresAt = new Date(Date.now() + SESSION_EXPIRY_SECONDS * 1000);
        
        await this.sessionRepo.create(user.id, token, chatId, expiresAt);
        await setWithExpiry(`session:${chatId}`, token, SESSION_EXPIRY_SECONDS);
        
        logger.info({ userId: user.id, username }, 'Owner account created');
        
        return {
          success: true,
          token,
          user,
          message: 'Owner account created successfully',
        };
      }

      const user = await this.userRepo.findByUsername(username);
      
      if (!user) {
        return {
          success: false,
          message: 'Invalid credentials',
        };
      }

      const isValidPassword = await this.verifyPassword(password, user.password_hash);
      
      if (!isValidPassword) {
        return {
          success: false,
          message: 'Invalid credentials',
        };
      }

      const payload: JWTPayload = {
        userId: user.id,
        chatId: user.chat_id,
        role: user.role,
      };
      
      const token = this.generateToken(payload);
      const expiresAt = new Date(Date.now() + SESSION_EXPIRY_SECONDS * 1000);
      
      await this.sessionRepo.deleteByUserId(user.id);
      await this.sessionRepo.create(user.id, token, chatId, expiresAt);
      await setWithExpiry(`session:${chatId}`, token, SESSION_EXPIRY_SECONDS);
      
      logger.info({ userId: user.id, username }, 'User logged in');
      
      return {
        success: true,
        token,
        user,
        message: 'Login successful',
      };
    } catch (error) {
      logger.error({ error, username }, 'Login error');
      return {
        success: false,
        message: 'An error occurred during login',
      };
    }
  }

  async validateSession(chatId: string): Promise<User | null> {
    try {
      const cachedToken = await get(`session:${chatId}`);
      
      if (!cachedToken) {
        const session = await this.sessionRepo.findByChatId(chatId);
        if (!session) {
          return null;
        }
        
        await setWithExpiry(`session:${chatId}`, session.token, SESSION_EXPIRY_SECONDS);
        const user = await this.userRepo.findById(session.user_id);
        return user;
      }

      const payload = this.verifyToken(cachedToken);
      if (!payload) {
        await del(`session:${chatId}`);
        return null;
      }

      const user = await this.userRepo.findById(payload.userId);
      return user;
    } catch (error) {
      logger.error({ error, chatId }, 'Session validation error');
      return null;
    }
  }

  async promoteUser(targetUsername: string, newRole: UserRole): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const user = await this.userRepo.findByUsername(targetUsername);
      
      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      await this.userRepo.updateRole(user.id, newRole);
      
      logger.info({ userId: user.id, username: targetUsername, newRole }, 'User role updated');
      
      return {
        success: true,
        message: `User ${targetUsername} promoted to ${newRole}`,
      };
    } catch (error) {
      logger.error({ error, targetUsername }, 'User promotion error');
      return {
        success: false,
        message: 'An error occurred during promotion',
      };
    }
  }
}
