import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Deterministic config for every test run; real .env values are not used.
    env: {
      DB_PROVIDER: 'postgres',
      DATABASE_URL: 'postgresql://unused@localhost:5432/unused',
      REDIS_URL: 'redis://127.0.0.1:6379',
      GROQ_API_KEY: '',
    },
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
