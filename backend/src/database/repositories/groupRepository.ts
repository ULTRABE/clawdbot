import { pool } from '../pool';
import { AuthorizedGroup } from '../../types';
import { logger } from '../../utils/logger';

export class GroupRepository {
  async authorize(chatId: string, authorizedBy: number): Promise<AuthorizedGroup> {
    try {
      const result = await pool.query<AuthorizedGroup>(
        `INSERT INTO authorized_groups (chat_id, authorized_by, created_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (chat_id) DO UPDATE SET authorized_by = $2
         RETURNING *`,
        [chatId, authorizedBy]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, chatId, authorizedBy }, 'Error authorizing group');
      throw error;
    }
  }

  async isAuthorized(chatId: string): Promise<boolean> {
    try {
      const result = await pool.query<{ exists: boolean }>(
        'SELECT EXISTS(SELECT 1 FROM authorized_groups WHERE chat_id = $1) as exists',
        [chatId]
      );
      return result.rows[0].exists;
    } catch (error) {
      logger.error({ error, chatId }, 'Error checking group authorization');
      throw error;
    }
  }

  async revoke(chatId: string): Promise<void> {
    try {
      await pool.query('DELETE FROM authorized_groups WHERE chat_id = $1', [chatId]);
    } catch (error) {
      logger.error({ error, chatId }, 'Error revoking group authorization');
      throw error;
    }
  }
}
