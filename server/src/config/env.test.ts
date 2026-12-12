import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const PG = 'postgresql://u:p@localhost:5432/db';
const MONGO = 'mongodb://localhost:27017/postdesk';

describe('DB_PROVIDER switching', () => {
  it('defaults to postgres', () => {
    expect(parseEnv({ DATABASE_URL: PG }).DB_PROVIDER).toBe('postgres');
  });

  it.each([
    ['mongo', 'mongo'],
    ['mongodb', 'mongo'],
    ['MongoDB', 'mongo'],
    [' mongo ', 'mongo'],
    ['postgres', 'postgres'],
    ['postgresql', 'postgres'],
    ['pg', 'postgres'],
  ])('accepts %j as %s', (value, expected) => {
    const e = parseEnv({ DB_PROVIDER: value, DATABASE_URL: PG, MONGO_URI: MONGO });
    expect(e.DB_PROVIDER).toBe(expected);
  });

  it('mongo needs only MONGO_URI, not DATABASE_URL', () => {
    const e = parseEnv({ DB_PROVIDER: 'mongo', MONGO_URI: 'mongodb+srv://u:p@cluster0.x.mongodb.net/postdesk' });
    expect(e.DB_PROVIDER).toBe('mongo');
    expect(e.DATABASE_URL).toBeUndefined();
  });

  it('postgres needs only DATABASE_URL, not MONGO_URI', () => {
    expect(parseEnv({ DB_PROVIDER: 'postgres', DATABASE_URL: PG }).MONGO_URI).toBeUndefined();
  });

  it('fails fast with a clear message when the selected database has no URL', () => {
    expect(() => parseEnv({ DB_PROVIDER: 'mongo', DATABASE_URL: PG })).toThrow(/MONGO_URI.*required when DB_PROVIDER=mongo/);
    expect(() => parseEnv({ DB_PROVIDER: 'postgres', MONGO_URI: MONGO })).toThrow(/DATABASE_URL.*required when DB_PROVIDER=postgres/);
  });

  it('rejects a URL for the wrong database', () => {
    expect(() => parseEnv({ DB_PROVIDER: 'mongo', MONGO_URI: PG })).toThrow(/MONGO_URI/);
    expect(() => parseEnv({ DB_PROVIDER: 'postgres', DATABASE_URL: MONGO })).toThrow(/DATABASE_URL/);
  });

  it('rejects an unknown provider', () => {
    expect(() => parseEnv({ DB_PROVIDER: 'mysql', DATABASE_URL: PG })).toThrow(/DB_PROVIDER/);
  });
});
