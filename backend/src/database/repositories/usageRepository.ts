import { pool } from '../pool';
import { UsageLog } from '../../types';
import { logger } from '../../utils/logger';

export class UsageRepository {
  async create(
    userId: number,
    modelIdentifier: string,
    inputSize: number,
    outputSize: number,
    executionDurationMs: number
  ): Promise<UsageLog> {
    try {
      const result = await pool.query<UsageLog>(
        `INSERT INTO usage_logs (user_id, model_identifier, input_size, output_size, execution_duration_ms, timestamp)
         VALUES ($1, $2, $3, $4, $5, NOW())
         RETURNING *`,
        [userId, modelIdentifier, inputSize, outputSize, executionDurationMs]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, userId }, 'Error creating usage log');
      throw error;
    }
  }

  async getMonthlyUsageByUser(userId: number): Promise<number> {
    try {
      const result = await pool.query<{ total: string }>(
        `SELECT COALESCE(SUM(input_size + output_size), 0) as total
         FROM usage_logs
         WHERE user_id = $1
         AND timestamp >= DATE_TRUNC('month', NOW())`,
        [userId]
      );
      return parseInt(result.rows[0].total, 10);
    } catch (error) {
      logger.error({ error, userId }, 'Error getting monthly usage');
      throw error;
    }
  }

  async getTotalMonthlyUsage(): Promise<number> {
    try {
      const result = await pool.query<{ total: string }>(
        `SELECT COALESCE(SUM(input_size + output_size), 0) as total
         FROM usage_logs
         WHERE timestamp >= DATE_TRUNC('month', NOW())`
      );
      return parseInt(result.rows[0].total, 10);
    } catch (error) {
      logger.error({ error }, 'Error getting total monthly usage');
      throw error;
    }
  }

  async getUserUsageStats(userId: number): Promise<{
    totalRequests: number;
    totalInputSize: number;
    totalOutputSize: number;
    avgDuration: number;
  }> {
    try {
      const result = await pool.query<{
        total_requests: string;
        total_input: string;
        total_output: string;
        avg_duration: string;
      }>(
        `SELECT 
          COUNT(*) as total_requests,
          COALESCE(SUM(input_size), 0) as total_input,
          COALESCE(SUM(output_size), 0) as total_output,
          COALESCE(AVG(execution_duration_ms), 0) as avg_duration
         FROM usage_logs
         WHERE user_id = $1`,
        [userId]
      );
      
      const row = result.rows[0];
      return {
        totalRequests: parseInt(row.total_requests, 10),
        totalInputSize: parseInt(row.total_input, 10),
        totalOutputSize: parseInt(row.total_output, 10),
        avgDuration: parseFloat(row.avg_duration),
      };
    } catch (error) {
      logger.error({ error, userId }, 'Error getting user usage stats');
      throw error;
    }
  }
}
