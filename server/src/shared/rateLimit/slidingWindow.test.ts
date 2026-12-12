import { describe, expect, it } from 'vitest';
import { MemorySlidingWindow } from './slidingWindow.js';

describe('sliding window rate limit', () => {
  it('allows up to the limit inside the window, then rejects with retry time', async () => {
    const rl = new MemorySlidingWindow();
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect((await rl.hit('k', 3, 60_000, t0 + i * 1000)).allowed).toBe(true);
    const blocked = await rl.hit('k', 3, 60_000, t0 + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(50_000); // oldest hit (t0) leaves the window at t0 + 60s
  });

  it('rolls: capacity frees up as old requests leave the window, unlike a fixed bucket', async () => {
    const rl = new MemorySlidingWindow();
    const t0 = 1_000_000;
    await rl.hit('k', 2, 60_000, t0);
    await rl.hit('k', 2, 60_000, t0 + 30_000);
    expect((await rl.hit('k', 2, 60_000, t0 + 59_000)).allowed).toBe(false);
    // first hit expired, second still counts: exactly one slot is free
    expect((await rl.hit('k', 2, 60_000, t0 + 60_001)).allowed).toBe(true);
    expect((await rl.hit('k', 2, 60_000, t0 + 60_002)).allowed).toBe(false);
  });

  it('keeps separate keys independent', async () => {
    const rl = new MemorySlidingWindow();
    await rl.hit('a', 1, 1000, 0);
    expect((await rl.hit('b', 1, 1000, 0)).allowed).toBe(true);
  });
});
