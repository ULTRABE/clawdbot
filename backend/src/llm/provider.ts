import { LLMProvider, LLMInput, LLMOutput } from '../types';
import { logger } from '../utils/logger';
import axios from 'axios';

export class OpenAICompatibleProvider implements LLMProvider {
  private apiKey: string;
  private baseUrl: string;
  private defaultModel: string;
  private timeout: number = 10000;

  constructor(apiKey: string, baseUrl: string, defaultModel: string) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.defaultModel = defaultModel;
  }

  async generateResponse(input: LLMInput): Promise<LLMOutput> {
    const startTime = Date.now();
    
    try {
      const messages = [];
      
      if (input.systemPrompt) {
        messages.push({
          role: 'system',
          content: input.systemPrompt,
        });
      }
      
      messages.push({
        role: 'user',
        content: input.prompt,
      });

      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: input.modelIdentifier || this.defaultModel,
          messages,
          max_tokens: input.maxTokens || 1000,
          temperature: input.temperature || 0.7,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: this.timeout,
        }
      );

      const durationMs = Date.now() - startTime;
      const text = response.data.choices[0]?.message?.content || '';
      
      return {
        text,
        modelUsed: input.modelIdentifier || this.defaultModel,
        inputSize: input.prompt.length,
        outputSize: text.length,
        durationMs,
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      logger.error({ error }, 'LLM provider error');
      
      return {
        text: 'I apologize, but I encountered an error processing your request. Please try again later.',
        modelUsed: input.modelIdentifier || this.defaultModel,
        inputSize: input.prompt.length,
        outputSize: 0,
        durationMs,
      };
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await axios.post(
        `${this.baseUrl}/embeddings`,
        {
          model: 'text-embedding-ada-002',
          input: text,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: this.timeout,
        }
      );

      return response.data.data[0]?.embedding || [];
    } catch (error) {
      logger.error({ error }, 'Embedding generation error');
      throw error;
    }
  }
}

export class MockLLMProvider implements LLMProvider {
  async generateResponse(input: LLMInput): Promise<LLMOutput> {
    const startTime = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const durationMs = Date.now() - startTime;
    
    const text = `Mock response to: ${input.prompt.substring(0, 50)}...`;
    
    return {
      text,
      modelUsed: input.modelIdentifier || 'mock-model',
      inputSize: input.prompt.length,
      outputSize: text.length,
      durationMs,
    };
  }

  async generateEmbedding(text: string): Promise<number[]> {
    return new Array(1536).fill(0).map(() => Math.random());
  }
}

export function createLLMProvider(): LLMProvider {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const defaultModel = process.env.LLM_DEFAULT_MODEL || 'gpt-3.5-turbo';

  if (!apiKey) {
    logger.warn('LLM_API_KEY not set, using mock provider');
    return new MockLLMProvider();
  }

  return new OpenAICompatibleProvider(apiKey, baseUrl, defaultModel);
}
