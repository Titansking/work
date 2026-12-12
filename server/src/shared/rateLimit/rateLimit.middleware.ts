import type { Request, RequestHandler } from 'express';
import { fail } from '../respond.js';
import { rateStore, type RateStore } from './slidingWindow.js';

interface Options {
  name: string;
  limit: number;
  windowMs: number;
  key?: (req: Request) => string;
  store?: () => RateStore;
}

/** Per-client key: the signed-in user when known, otherwise the IP. */
const defaultKey = (req: Request) => (req.user ? `u:${req.user.id}` : `ip:${req.ip}`);

export function rateLimit({ name, limit, windowMs, key = defaultKey, store = rateStore }: Options): RequestHandler {
  return async (req, res, next) => {
    let result;
    try {
      result = await store().hit(`${name}:${key(req)}`, limit, windowMs);
    } catch (err) {
      // Fail open: a Redis outage must not take the API down.
      console.warn(`[rate-limit] ${name} skipped:`, (err as Error).message);
      return next();
    }
    res.setHeader('RateLimit-Limit', limit);
    res.setHeader('RateLimit-Remaining', result.remaining);
    res.setHeader('RateLimit-Policy', `${limit};w=${Math.round(windowMs / 1000)}`);
    if (result.allowed) return next();
    const retryAfter = Math.ceil(result.retryAfterMs / 1000);
    res.setHeader('Retry-After', retryAfter);
    fail(res, 429, `Too many requests. Try again in ${retryAfter}s`, { retryAfterSeconds: retryAfter, limit, windowSeconds: windowMs / 1000 });
  };
}
