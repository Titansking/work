import { Queue } from 'bullmq';
import { env } from '../../config/env.js';
import { redisConnection } from '../../shared/redis.js';

export const PUBLISH_QUEUE = 'publish';

export interface PublishQueue {
  /** BullMQ jobId = idempotency key, so the same job cannot be queued twice while it exists. */
  enqueue(publishJobId: string, idempotencyKey: string, delayMs: number): Promise<void>;
  remove(idempotencyKey: string): Promise<void>;
}

let queue: Queue | null = null;
const getQueue = () => (queue ??= new Queue(PUBLISH_QUEUE, { connection: redisConnection }));

export const bullPublishQueue: PublishQueue = {
  async enqueue(publishJobId, idempotencyKey, delayMs) {
    await getQueue().add(
      'publish',
      { publishJobId },
      {
        jobId: idempotencyKey,
        delay: Math.max(0, delayMs),
        attempts: env.PUBLISH_ATTEMPTS,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 500,
      },
    );
  },
  async remove(idempotencyKey) {
    await getQueue().remove(idempotencyKey);
  },
};
