import { pool } from '../pool';
import { User, UserRole } from '../../types';
import { logger } from '../../utils/logger';

export class UserRepository {
  async findByUsername(username: string): Promise<User | null> {
    try {
      const result = await pool.query<User>(
        'SELECT * FROM users WHERE username = $1',
        [username]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, username }, 'Error finding user by username');
      throw error;
    }
  }

  async findByChatId(chatId: string): Promise<User | null> {
    try {
      const result = await pool.query<User>(
        'SELECT * FROM users WHERE chat_id = $1',
        [chatId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, chatId }, 'Error finding user by chat_id');
      throw error;
    }
  }

  async findById(id: number): Promise<User | null> {
    try {
      const result = await pool.query<User>(
        'SELECT * FROM users WHERE id = $1',
        [id]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, id }, 'Error finding user by id');
      throw error;
    }
  }

  async create(
    username: string,
    passwordHash: string,
    chatId: string,
    role: UserRole = 'user'
  ): Promise<User> {
    try {
      const result = await pool.query<User>(
        `INSERT INTO users (username, password_hash, chat_id, role, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())
         RETURNING *`,
        [username, passwordHash, chatId, role]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, username, chatId }, 'Error creating user');
      throw error;
    }
  }

  async updateRole(userId: number, role: UserRole): Promise<User | null> {
    try {
      const result = await pool.query<User>(
        `UPDATE users SET role = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [role, userId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, userId, role }, 'Error updating user role');
      throw error;
    }
  }

  async count(): Promise<number> {
    try {
      const result = await pool.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM users'
      );
      return parseInt(result.rows[0].count, 10);
    } catch (error) {
      logger.error({ error }, 'Error counting users');
      throw error;
    }
  }
}
