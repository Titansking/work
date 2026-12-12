import { randomUUID } from 'node:crypto';
import type { Platform } from '@prisma/client';

export interface PublishRequest {
  idempotencyKey: string;
  platform: Platform;
  text: string;
}

export interface SocialProvider {
  readonly name: string;
  publish(req: PublishRequest): Promise<{ externalId: string }>;
}

/**
 * MOCK provider. Does not call Facebook or Instagram.
 * Fails randomly at `failureRate` so retries can be observed, and honours the
 * idempotency key the way real APIs do: the same key returns the same post id.
 */
export class MockSocialProvider implements SocialProvider {
  readonly name = 'mock';
  private published = new Map<string, string>();
  private failureRate: number;
  private random: () => number;

  constructor(failureRate: number, random: () => number = Math.random) {
    this.failureRate = failureRate;
    this.random = random;
  }

  async publish(req: PublishRequest) {
    const existing = this.published.get(req.idempotencyKey);
    if (existing) return { externalId: existing };
    await new Promise((r) => setTimeout(r, 300 + this.random() * 700));
    if (this.random() < this.failureRate) {
      throw new Error(`Mock ${req.platform} API: 503 Service Unavailable (simulated)`);
    }
    const externalId = `mock_${req.platform}_${randomUUID().slice(0, 8)}`;
    this.published.set(req.idempotencyKey, externalId);
    return { externalId };
  }
}
