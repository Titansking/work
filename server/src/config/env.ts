import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  MOCK_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.25),
  PUBLISH_ATTEMPTS: z.coerce.number().int().min(1).default(3),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).default(168),
  DEMO_EMAIL: z.string().email().default('demo@postdesk.app'),
  DEMO_PASSWORD: z.string().min(8).default('Demo@12345'),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(300),
  AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  RUN_WORKER: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
});

export const env = schema.parse(process.env);
