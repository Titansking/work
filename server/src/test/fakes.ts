import type { PublishJob } from '@prisma/client';
import type { PostRepository, PostWithRelations } from '../features/posts/post.repository.js';
import type { PublishJobRepository } from '../features/publishing/publishJob.repository.js';
import type { PublishQueue } from '../features/publishing/publish.queue.js';

export function makePost(overrides: Partial<PostWithRelations> = {}): PostWithRelations {
  return {
    id: 'post-1',
    businessName: 'Chai Corner',
    businessDetails: 'Family-run tea stall in Pune since 2015. Serves masala chai and snacks.',
    topic: 'Monsoon special',
    targetAudience: 'College students',
    tone: 'friendly',
    platforms: ['facebook', 'instagram'],
    caption: 'Rainy days call for hot masala chai.',
    hashtags: ['#chai', '#pune'],
    cta: 'Drop by today.',
    status: 'draft',
    validation: { blocking: [], warnings: [] },
    generationMeta: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    history: [],
    jobs: [],
    ...overrides,
  };
}

export function fakePostRepo(posts: PostWithRelations[]) {
  const events: { postId: string; action: string }[] = [];
  const repo: PostRepository = {
    create: async () => {
      throw new Error('not used');
    },
    findById: async (id) => posts.find((p) => p.id === id) ?? null,
    list: async () => posts,
    update: async (id, data) => {
      const p = posts.find((x) => x.id === id)!;
      Object.assign(p, data);
      return p;
    },
    addEvent: async (postId, action) => {
      events.push({ postId, action });
    },
  };
  return { repo, events };
}

/** In-memory job store that enforces the same unique key as the database (Prisma P2002). */
export function fakeJobRepo() {
  const jobs: PublishJob[] = [];
  const repo: PublishJobRepository = {
    create: async (data) => {
      if (jobs.some((j) => j.idempotencyKey === data.idempotencyKey)) {
        throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
      }
      const job: PublishJob = {
        id: `job-${jobs.length + 1}`,
        attempts: 0,
        lastError: null,
        externalId: null,
        publishedAt: null,
        logs: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      jobs.push(job);
      return job;
    },
    findById: async (id) => jobs.find((j) => j.id === id) ?? null,
    findByKey: async (key) => jobs.find((j) => j.idempotencyKey === key) ?? null,
    list: async () => [],
    update: async (id, data) => {
      const j = jobs.find((x) => x.id === id)!;
      Object.assign(j, data);
      return j;
    },
    countByStatus: async () => ({ queued: 0, scheduled: 0, processing: 0, published: 0, failed: 0 }),
  };
  return { repo, jobs };
}

export function fakeQueue() {
  const enqueued: { id: string; key: string; delay: number }[] = [];
  const queue: PublishQueue = {
    enqueue: async (id, key, delay) => {
      enqueued.push({ id, key, delay });
    },
    remove: async () => {},
  };
  return { queue, enqueued };
}
