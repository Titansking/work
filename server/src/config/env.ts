import 'dotenv/config';
import { z } from 'zod';

const provider = z.preprocess(
  (v) => {
    const s = String(v ?? 'postgres').trim().toLowerCase();
    return s === 'mongodb' ? 'mongo' : s === 'postgresql' || s === 'pg' ? 'postgres' : s;
  },
  z.enum(['postgres', 'mongo']),
);

export const envSchema = z.object({
  DB_PROVIDER: provider,
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().optional(),
  MONGO_URI: z.string().optional(),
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
}).superRefine((e, ctx) => {
  // The connection string for the selected database is required; the other one is ignored.
  if (e.DB_PROVIDER === 'postgres' && !e.DATABASE_URL?.startsWith('postgres')) {
    ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'DATABASE_URL (postgres://...) is required when DB_PROVIDER=postgres' });
  }
  if (e.DB_PROVIDER === 'mongo' && !e.MONGO_URI?.startsWith('mongodb')) {
    ctx.addIssue({ code: 'custom', path: ['MONGO_URI'], message: 'MONGO_URI (mongodb://... or mongodb+srv://...) is required when DB_PROVIDER=mongo' });
  }
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${lines}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
