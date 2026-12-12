import { describe, expect, it } from 'vitest';
import { fakeJobRepo, fakePostRepo, fakeQueue, makePost } from '../../test/fakes.js';
import { MockSocialProvider } from './mockProvider.js';
import { NonRetryableError, processPublishJob } from './publish.processor.js';
import { PublishingService } from './publishing.service.js';

function setup(postOverrides = {}) {
  const post = makePost({ status: 'approved', ...postOverrides });
  const posts = fakePostRepo([post]);
  const jobs = fakeJobRepo();
  const q = fakeQueue();
  const service = new PublishingService(posts.repo, jobs.repo, q.queue, 3);
  return { post, posts, jobs, q, service };
}

describe('PublishingService', () => {
  it('only publishes approved posts', async () => {
    const { service, q } = setup({ status: 'draft' });
    await expect(service.requestPublish('post-1', { mode: 'now' }, 'asha')).rejects.toMatchObject({ status: 409 });
    expect(q.enqueued).toHaveLength(0);
  });

  it('creates one job per platform and is idempotent on repeat requests', async () => {
    const { service, q } = setup();
    const first = await service.requestPublish('post-1', { mode: 'now' }, 'asha');
    const second = await service.requestPublish('post-1', { mode: 'now' }, 'asha');
    expect(first.created.map((j) => j.platform)).toEqual(['facebook', 'instagram']);
    expect(second.created).toHaveLength(0);
    expect(second.duplicates).toHaveLength(2);
    expect(q.enqueued).toHaveLength(2);
    expect(q.enqueued[0]?.key).toBe('post-1-facebook');
  });

  it('schedules with a delay and rejects past dates', async () => {
    const { service, q } = setup();
    await expect(service.requestPublish('post-1', { mode: 'schedule', scheduledAt: new Date(Date.now() - 1000) }, 'a')).rejects.toMatchObject({ status: 400 });
    const res = await service.requestPublish('post-1', { mode: 'schedule', scheduledAt: new Date(Date.now() + 60_000) }, 'a');
    expect(res.created[0]?.status).toBe('scheduled');
    expect(q.enqueued[0]!.delay).toBeGreaterThan(50_000);
  });
});

describe('processPublishJob retries', () => {
  async function queuedJob() {
    const ctx = setup();
    await ctx.service.requestPublish('post-1', { mode: 'now' }, 'asha');
    return { ...ctx, job: ctx.jobs.jobs[0]! };
  }

  it('keeps the job queued on a non-final failure so the queue retries', async () => {
    const { posts, jobs, job } = await queuedJob();
    const provider = new MockSocialProvider(1); // always fails
    await expect(processPublishJob({ publishJobId: job.id, attempt: 1, maxAttempts: 3 }, { posts: posts.repo, jobs: jobs.repo, provider })).rejects.toThrow();
    expect(job.status).toBe('queued');
    expect(job.lastError).toMatch(/simulated/);
  });

  it('marks the job failed after the final attempt', async () => {
    const { posts, jobs, job } = await queuedJob();
    const provider = new MockSocialProvider(1);
    await expect(processPublishJob({ publishJobId: job.id, attempt: 3, maxAttempts: 3 }, { posts: posts.repo, jobs: jobs.repo, provider })).rejects.toThrow();
    expect(job.status).toBe('failed');
  });

  it('publishes once and skips if the job runs again', async () => {
    const { posts, jobs, job } = await queuedJob();
    const provider = new MockSocialProvider(0);
    const deps = { posts: posts.repo, jobs: jobs.repo, provider };
    const first = await processPublishJob({ publishJobId: job.id, attempt: 1, maxAttempts: 3 }, deps);
    const again = await processPublishJob({ publishJobId: job.id, attempt: 1, maxAttempts: 3 }, deps);
    expect(job.status).toBe('published');
    expect(again).toEqual({ skipped: true, externalId: first.externalId });
  });

  it('does not publish a post that lost its approval', async () => {
    const { post, posts, jobs, job } = await queuedJob();
    post.status = 'rejected';
    const deps = { posts: posts.repo, jobs: jobs.repo, provider: new MockSocialProvider(0) };
    await expect(processPublishJob({ publishJobId: job.id, attempt: 1, maxAttempts: 3 }, deps)).rejects.toBeInstanceOf(NonRetryableError);
    expect(job.status).toBe('failed');
  });
});
