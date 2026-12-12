import { describe, expect, it } from 'vitest';
import { parseEnv } from './config/env.js';
import { createRepositories } from './repositories.js';

describe('createRepositories', () => {
  it('builds the Postgres implementation for DB_PROVIDER=postgres without connecting', () => {
    const repos = createRepositories(parseEnv({ DB_PROVIDER: 'postgres', DATABASE_URL: 'postgresql://x@127.0.0.1:1/none' }));
    expect(repos.provider).toBe('postgres');
    expect(Object.keys(repos)).toEqual(expect.arrayContaining(['posts', 'jobs', 'auth', 'dashboard', 'connect', 'disconnect']));
  });

  it('builds the MongoDB implementation for DB_PROVIDER=mongodb without connecting', () => {
    const repos = createRepositories(parseEnv({ DB_PROVIDER: 'mongodb', MONGO_URI: 'mongodb://127.0.0.1:1/none' }));
    expect(repos.provider).toBe('mongo');
    expect(typeof repos.posts.findById).toBe('function');
  });

  it('exposes the same repository methods for both providers', () => {
    const pg = createRepositories(parseEnv({ DATABASE_URL: 'postgresql://x@127.0.0.1:1/none' }));
    const mongo = createRepositories(parseEnv({ DB_PROVIDER: 'mongo', MONGO_URI: 'mongodb://127.0.0.1:1/none' }));
    for (const key of ['posts', 'jobs', 'auth', 'dashboard'] as const) {
      expect(Object.keys(mongo[key]).sort()).toEqual(Object.keys(pg[key]).sort());
    }
  });
});
