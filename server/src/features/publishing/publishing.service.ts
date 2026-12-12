import type { Platform, PublishJob } from '@prisma/client';
import { AppError, conflict, isDuplicateKeyError, notFound } from '../../shared/errors.js';
import type { PostRepository } from '../posts/post.repository.js';
import type { PublishJobRepository } from './publishJob.repository.js';
import type { PublishQueue } from './publish.queue.js';

export const idempotencyKey = (postId: string, platform: Platform) => `${postId}-${platform}`;

export interface PublishRequestInput {
  mode: 'now' | 'schedule';
  scheduledAt?: Date;
}

export class PublishingService {
  private posts: PostRepository;
  private jobs: PublishJobRepository;
  private queue: PublishQueue;
  private maxAttempts: number;

  constructor(posts: PostRepository, jobs: PublishJobRepository, queue: PublishQueue, maxAttempts: number) {
    this.posts = posts;
    this.jobs = jobs;
    this.queue = queue;
    this.maxAttempts = maxAttempts;
  }

  /**
   * Creates one publish job per platform. Only approved posts can be published.
   * The unique idempotency key means a repeated request (double click, retry from the
   * client, second tab) returns the existing job instead of publishing twice.
   */
  async requestPublish(postId: string, input: PublishRequestInput, actor: string) {
    const post = await this.posts.findById(postId);
    if (!post) throw notFound('Post');
    if (post.status !== 'approved') {
      throw conflict('Post must be approved before it can be published.');
    }

    const scheduledAt = input.mode === 'schedule' ? input.scheduledAt ?? null : null;
    if (input.mode === 'schedule' && (!scheduledAt || scheduledAt.getTime() <= Date.now())) {
      throw new AppError(400, 'scheduledAt must be a future date.');
    }

    const created: PublishJob[] = [];
    const duplicates: PublishJob[] = [];
    for (const platform of post.platforms) {
      const key = idempotencyKey(post.id, platform);
      try {
        const job = await this.jobs.create({
          postId: post.id,
          platform,
          idempotencyKey: key,
          status: scheduledAt ? 'scheduled' : 'queued',
          scheduledAt,
          maxAttempts: this.maxAttempts,
        });
        created.push(job);
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err;
        const existing = await this.jobs.findByKey(key);
        if (existing) duplicates.push(existing);
      }
    }

    for (const job of created) {
      const delay = job.scheduledAt ? job.scheduledAt.getTime() - Date.now() : 0;
      try {
        await this.queue.enqueue(job.id, job.idempotencyKey, delay);
        await this.jobs.update(job.id, {}, {
          level: 'info',
          message: job.scheduledAt ? `Scheduled for ${job.scheduledAt.toISOString()}` : 'Queued for immediate publishing',
        });
      } catch (err) {
        await this.jobs.update(job.id, { status: 'failed', lastError: `Could not enqueue: ${(err as Error).message}` });
        throw new AppError(503, 'Queue unavailable, job marked failed. Retry from the jobs page.');
      }
    }

    if (created.length) {
      await this.posts.addEvent(post.id, 'publish_requested', actor, scheduledAt ? `Scheduled ${scheduledAt.toISOString()}` : 'Publish now');
    }
    return { created, duplicates };
  }

  /** Manual retry of a job that exhausted its automatic retries. */
  async retry(jobId: string) {
    const job = await this.jobs.findById(jobId);
    if (!job) throw notFound('Job');
    if (job.status !== 'failed') throw conflict('Only failed jobs can be retried.');
    await this.queue.remove(job.idempotencyKey);
    const updated = await this.jobs.update(
      job.id,
      { status: 'queued', attempts: 0, lastError: null, scheduledAt: null },
      { level: 'info', message: 'Manual retry requested' },
    );
    await this.queue.enqueue(job.id, job.idempotencyKey, 0);
    return updated;
  }
}
