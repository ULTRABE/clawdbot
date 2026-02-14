import { pool } from '../pool';
import { Session } from '../../types';
import { logger } from '../../utils/logger';

export class SessionRepository {
  async create(
    userId: number,
    token: string,
    chatId: string,
    expiresAt: Date
  ): Promise<Session> {
    try {
      const result = await pool.query<Session>(
        `INSERT INTO sessions (user_id, token, chat_id, expires_at, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         RETURNING *`,
        [userId, token, chatId, expiresAt]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, userId, chatId }, 'Error creating session');
      throw error;
    }
  }

  async findByToken(token: string): Promise<Session | null> {
    try {
      const result = await pool.query<Session>(
        'SELECT * FROM sessions WHERE token = $1 AND expires_at > NOW()',
        [token]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error }, 'Error finding session by token');
      throw error;
    }
  }

  async findByChatId(chatId: string): Promise<Session | null> {
    try {
      const result = await pool.query<Session>(
        'SELECT * FROM sessions WHERE chat_id = $1 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
        [chatId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, chatId }, 'Error finding session by chat_id');
      throw error;
    }
  }

  async deleteByUserId(userId: number): Promise<void> {
    try {
      await pool.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    } catch (error) {
      logger.error({ error, userId }, 'Error deleting sessions by user_id');
      throw error;
    }
  }

  async deleteExpired(): Promise<void> {
    try {
      await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
    } catch (error) {
      logger.error({ error }, 'Error deleting expired sessions');
      throw error;
    }
  }
}
