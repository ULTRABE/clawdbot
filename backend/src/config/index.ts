import dotenv from 'dotenv';

dotenv.config();

interface Config {
  botToken: string;
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  adminUsername: string;
  adminPassword: string;
  monthlyBudgetLimit: number;
  port: number;
  nodeEnv: string;
}

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (!value) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Invalid number for environment variable: ${key}`);
  }
  return parsed;
}

export const config: Config = {
  botToken: getEnvVar('BOT_TOKEN'),
  databaseUrl: getEnvVar('DATABASE_URL'),
  redisUrl: getEnvVar('REDIS_URL'),
  jwtSecret: getEnvVar('JWT_SECRET'),
  adminUsername: getEnvVar('ADMIN_USERNAME'),
  adminPassword: getEnvVar('ADMIN_PASSWORD'),
  monthlyBudgetLimit: getEnvNumber('MONTHLY_BUDGET_LIMIT', 100000),
  port: getEnvNumber('PORT', 3000),
  nodeEnv: getEnvVar('NODE_ENV', 'production'),
};
