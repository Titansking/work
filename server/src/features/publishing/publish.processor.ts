import type { PostRepository } from '../posts/post.repository.js';
import type { PublishJobRepository } from './publishJob.repository.js';
import type { SocialProvider } from './mockProvider.js';

export class NonRetryableError extends Error {}

export interface ProcessContext {
  publishJobId: string;
  attempt: number; // 1-based attempt number
  maxAttempts: number;
}

export interface ProcessDeps {
  posts: PostRepository;
  jobs: PublishJobRepository;
  provider: SocialProvider;
}

/**
 * Executes one publish attempt. Throwing tells the queue to retry (with backoff),
 * unless it is a NonRetryableError. The job is marked failed only on the final attempt.
 */
export async function processPublishJob(ctx: ProcessContext, deps: ProcessDeps) {
  const job = await deps.jobs.findById(ctx.publishJobId);
  if (!job) throw new NonRetryableError(`Publish job ${ctx.publishJobId} not found`);
  if (job.status === 'published') return { skipped: true, externalId: job.externalId };

  const post = await deps.posts.findById(job.postId);
  if (!post || post.status !== 'approved') {
    await deps.jobs.update(
      job.id,
      { status: 'failed', lastError: 'Post is no longer approved' },
      { level: 'error', message: 'Blocked: post is not approved' },
    );
    throw new NonRetryableError('Post is not approved');
  }

  await deps.jobs.update(
    job.id,
    { status: 'processing', attempts: ctx.attempt },
    { level: 'info', message: `Attempt ${ctx.attempt}/${ctx.maxAttempts} started via ${deps.provider.name} provider` },
  );

  try {
    const text = `${post.caption}\n\n${post.cta}\n\n${post.hashtags.join(' ')}`;
    const { externalId } = await deps.provider.publish({ idempotencyKey: job.idempotencyKey, platform: job.platform, text });
    await deps.jobs.update(
      job.id,
      { status: 'published', externalId, publishedAt: new Date(), lastError: null },
      { level: 'info', message: `Published to ${job.platform} (${externalId})` },
    );
    return { skipped: false, externalId };
  } catch (err) {
    const message = (err as Error).message;
    const final = ctx.attempt >= ctx.maxAttempts;
    await deps.jobs.update(
      job.id,
      { status: final ? 'failed' : 'queued', lastError: message },
      { level: 'error', message: final ? `Attempt ${ctx.attempt} failed, no retries left: ${message}` : `Attempt ${ctx.attempt} failed, will retry: ${message}` },
    );
    throw err;
  }
}
