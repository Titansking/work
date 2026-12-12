import { UnrecoverableError, Worker } from 'bullmq';
import { env } from '../../config/env.js';
import { redisConnection } from '../../shared/redis.js';
import { prismaPostRepository } from '../posts/post.repository.js';
import { MockSocialProvider } from './mockProvider.js';
import { NonRetryableError, processPublishJob } from './publish.processor.js';
import { PUBLISH_QUEUE } from './publish.queue.js';
import { prismaPublishJobRepository } from './publishJob.repository.js';

export function startPublishWorker() {
  const deps = {
    posts: prismaPostRepository,
    jobs: prismaPublishJobRepository,
    provider: new MockSocialProvider(env.MOCK_FAILURE_RATE),
  };

  const worker = new Worker(
    PUBLISH_QUEUE,
    async (job) => {
      try {
        return await processPublishJob(
          { publishJobId: job.data.publishJobId, attempt: job.attemptsMade + 1, maxAttempts: job.opts.attempts ?? 1 },
          deps,
        );
      } catch (err) {
        if (err instanceof NonRetryableError) throw new UnrecoverableError(err.message);
        throw err;
      }
    },
    {
      connection: redisConnection,
      concurrency: 5,
      // Fewer idle Redis calls, keeps hosted free tiers within quota.
      drainDelay: 30,
      stalledInterval: 60_000,
    },
  );

  worker.on('failed', (job, err) => console.warn(`[worker] job ${job?.id} attempt failed: ${err.message}`));
  worker.on('completed', (job) => console.log(`[worker] job ${job.id} completed`));
  return worker;
}
