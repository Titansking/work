import Groq from 'groq-sdk';
import { env } from '../../config/env.js';

export interface LlmClient {
  readonly provider: string;
  json<T>(system: string, user: string): Promise<T>;
}

class GroqLlm implements LlmClient {
  readonly provider = `groq:${env.GROQ_MODEL}`;
  private client = new Groq({ apiKey: env.GROQ_API_KEY });

  async json<T>(system: string, user: string): Promise<T> {
    const res = await this.client.chat.completions.create({
      model: env.GROQ_MODEL,
      temperature: 0.8,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    });
    const raw = res.choices[0]?.message?.content ?? '{}';
    return JSON.parse(raw) as T;
  }
}

export const llm: LlmClient | null = env.GROQ_API_KEY ? new GroqLlm() : null;
