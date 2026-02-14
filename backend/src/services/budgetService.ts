import { UsageRepository } from '../database/repositories/usageRepository';
import { BudgetStatus } from '../types';
import { config } from '../config';
import { logger } from '../utils/logger';

export class BudgetService {
  private usageRepo: UsageRepository;

  constructor() {
    this.usageRepo = new UsageRepository();
  }

  async checkBudget(): Promise<BudgetStatus> {
    try {
      const currentMonthUsage = await this.usageRepo.getTotalMonthlyUsage();
      const limit = config.monthlyBudgetLimit;
      
      return {
        currentMonthUsage,
        limit,
        exceeded: currentMonthUsage >= limit,
      };
    } catch (error) {
      logger.error({ error }, 'Budget check error');
      return {
        currentMonthUsage: 0,
        limit: config.monthlyBudgetLimit,
        exceeded: false,
      };
    }
  }

  async logUsage(
    userId: number,
    modelIdentifier: string,
    inputSize: number,
    outputSize: number,
    executionDurationMs: number
  ): Promise<void> {
    try {
      await this.usageRepo.create(
        userId,
        modelIdentifier,
        inputSize,
        outputSize,
        executionDurationMs
      );
    } catch (error) {
      logger.error({ error, userId }, 'Usage logging error');
    }
  }

  async getUserStats(userId: number): Promise<{
    totalRequests: number;
    totalInputSize: number;
    totalOutputSize: number;
    avgDuration: number;
  }> {
    try {
      return await this.usageRepo.getUserUsageStats(userId);
    } catch (error) {
      logger.error({ error, userId }, 'Get user stats error');
      return {
        totalRequests: 0,
        totalInputSize: 0,
        totalOutputSize: 0,
        avgDuration: 0,
      };
    }
  }
}
