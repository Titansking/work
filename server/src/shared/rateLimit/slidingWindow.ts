import { Redis } from 'ioredis';
import { env } from '../../config/env.js';

export interface RateResult {
  allowed: boolean;
  remaining: number;
  /** ms until the oldest request in the window expires (0 when allowed) */
  retryAfterMs: number;
}

/** Sliding window log: counts requests in the last `windowMs`, not a fixed calendar bucket. */
export interface RateStore {
  hit(key: string, limit: number, windowMs: number, now?: number): Promise<RateResult>;
}

// Atomic in Redis: drop entries older than the window, count, then add or reject.
const SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count < limit then
  redis.call('ZADD', key, now, ARGV[4])
  redis.call('PEXPIRE', key, window)
  return {1, limit - count - 1, 0}
end
local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
return {0, 0, tonumber(oldest[2]) + window - now}
`;

export class RedisSlidingWindow implements RateStore {
  private redis: Redis;
  private seq = 0;
  constructor(url: string) {
    this.redis = new Redis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
    this.redis.on('error', (e) => console.warn('[rate-limit] redis error:', e.message));
  }
  async hit(key: string, limit: number, windowMs: number, now = Date.now()): Promise<RateResult> {
    const member = `${now}-${process.pid}-${this.seq++}`;
    const [allowed, remaining, retry] = (await this.redis.eval(SCRIPT, 1, `rl:${key}`, now, windowMs, limit, member)) as number[];
    return { allowed: allowed === 1, remaining: remaining ?? 0, retryAfterMs: Math.max(0, retry ?? 0) };
  }
}

/** Same algorithm in memory, used by tests. */
export class MemorySlidingWindow implements RateStore {
  private log = new Map<string, number[]>();
  async hit(key: string, limit: number, windowMs: number, now = Date.now()): Promise<RateResult> {
    const entries = (this.log.get(key) ?? []).filter((t) => t > now - windowMs);
    if (entries.length < limit) {
      entries.push(now);
      this.log.set(key, entries);
      return { allowed: true, remaining: limit - entries.length, retryAfterMs: 0 };
    }
    this.log.set(key, entries);
    return { allowed: false, remaining: 0, retryAfterMs: entries[0]! + windowMs - now };
  }
}

let store: RateStore | null = null;
export const rateStore = () => (store ??= new RedisSlidingWindow(env.REDIS_URL));
