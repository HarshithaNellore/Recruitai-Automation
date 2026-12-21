import { Injectable, Logger } from '@nestjs/common';

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GroqChatOptions {
  messages: GroqMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: { type: 'json_object' };
}

@Injectable()
export class GroqService {
  private readonly logger = new Logger(GroqService.name);
  private readonly apiKey: string | null;
  private readonly model: string;
  private readonly endpoint = 'https://api.groq.com/openai/v1/chat/completions';

  constructor() {
    this.apiKey = process.env.GROQ_API_KEY || null;
    this.model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

    if (this.apiKey) {
      this.logger.log(`Groq client initialized (model: ${this.model})`);
    } else {
      this.logger.warn('No GROQ_API_KEY found. Groq calls will fall back.');
    }
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  getModel(): string {
    return this.model;
  }

  async chatCompletion(options: GroqChatOptions): Promise<string> {
    if (!this.apiKey) {
      throw new Error('GROQ_API_KEY is not configured');
    }

    const body: Record<string, unknown> = {
      model: this.model,
      messages: options.messages,
      reasoning_effort: 'low',
      max_tokens: options.maxTokens ?? 1500,
    };

    if (options.temperature !== undefined) {
      body.temperature = options.temperature;
    }
    if (options.responseFormat) {
      body.response_format = options.responseFormat;
    }

    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errBody = await res.text();
      this.logger.error(`Groq API error (status ${res.status}): ${errBody}`);
      throw new Error(`Groq API ${res.status}: ${errBody}`);
    }

    const rawBody = await res.text();
    let data: any;
    try {
      data = JSON.parse(rawBody);
    } catch {
      this.logger.error(`Groq API invalid JSON (status ${res.status}): ${rawBody}`);
      throw new Error(`Groq API ${res.status}: invalid JSON response`);
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.trim().length === 0) {
      this.logger.error(`Groq API empty reply (status ${res.status}): ${rawBody}`);
      throw new Error(`Groq API ${res.status}: empty reply`);
    }

    return content.trim();
  }
}
