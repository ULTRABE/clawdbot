export type UserRole = 'owner' | 'admin' | 'user';

export interface User {
  id: number;
  username: string;
  password_hash: string;
  role: UserRole;
  chat_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface Session {
  id: number;
  user_id: number;
  token: string;
  chat_id: string;
  expires_at: Date;
  created_at: Date;
}

export interface UsageLog {
  id: number;
  user_id: number;
  model_identifier: string;
  input_size: number;
  output_size: number;
  execution_duration_ms: number;
  timestamp: Date;
}

export interface AuthorizedGroup {
  id: number;
  chat_id: string;
  authorized_by: number;
  created_at: Date;
}

export interface ModelPreference {
  id: number;
  user_id: number;
  model_identifier: string;
  created_at: Date;
  updated_at: Date;
}

export interface LLMInput {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
  modelIdentifier?: string;
}

export interface LLMOutput {
  text: string;
  modelUsed: string;
  inputSize: number;
  outputSize: number;
  durationMs: number;
}

export interface LLMProvider {
  generateResponse(input: LLMInput): Promise<LLMOutput>;
  generateEmbedding?(text: string): Promise<number[]>;
}

export interface JWTPayload {
  userId: number;
  chatId: string;
  role: UserRole;
}

export interface BudgetStatus {
  currentMonthUsage: number;
  limit: number;
  exceeded: boolean;
}
