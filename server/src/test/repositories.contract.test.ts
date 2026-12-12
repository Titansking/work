import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseEnv } from '../config/env.js';
import { isDuplicateKeyError } from '../shared/errors.js';
import { createRepositories, type Repositories } from '../repositories.js';
import { PublishingService } from '../features/publishing/publishing.service.js';
import { processPublishJob } from '../features/publishing/publish.processor.js';
import { MockSocialProvider } from '../features/publishing/mockProvider.js';
import { fakeQueue } from './fakes.js';

/**
 * One behaviour contract, run against every database. Proves that switching
 * DB_PROVIDER keeps the same results, including idempotency and auth.
 *
 * MongoDB: always runs (in-memory server).
 * Postgres: runs when TEST_DATABASE_URL is set (migrations are applied first).
 * Assertions compare before/after values, so no data is ever deleted.
 */
const providers: { name: 'mongo' | 'postgres'; setup: () => Promise<{ repos: Repositories; teardown: () => Promise<void> }> }[] = [
  {
    name: 'mongo',
    setup: async () => {
      const server = await MongoMemoryServer.create();
      const repos = createRepositories(parseEnv({ DB_PROVIDER: 'mongo', MONGO_URI: `${server.getUri()}postdesk-test` }));
      await repos.connect();
      return { repos, teardown: async () => { await repos.disconnect(); await server.stop(); } };
    },
  },
];

const pgUrl = process.env.TEST_DATABASE_URL;
if (pgUrl) {
  providers.push({
    name: 'postgres',
    setup: async () => {
      execSync('./node_modules/.bin/prisma migrate deploy', {
        env: { ...process.env, DATABASE_URL: pgUrl },
        stdio: 'ignore',
      });
      const repos = createRepositories(parseEnv({ DB_PROVIDER: 'postgres', DATABASE_URL: pgUrl }));
      await repos.connect();
      return { repos, teardown: () => repos.disconnect() };
    },
  });
}

const newPost = (overrides: Record<string, unknown> = {}) => ({
  businessName: 'Chai Corner',
  businessDetails: 'Family-run tea stall in Pune since 2015.',
  topic: `Monsoon ${randomUUID().slice(0, 6)}`,
  targetAudience: 'Students',
  tone: 'friendly' as const,
  platforms: ['facebook', 'instagram'] as ('facebook' | 'instagram')[],
  caption: 'Hot chai on rainy days.',
  hashtags: ['#chai'],
  cta: 'Visit today',
  validation: { blocking: [], warnings: [] },
  ...overrides,
});

describe.each(providers)('repository contract: $name', ({ name, setup }) => {
  let repos: Repositories;
  let teardown: () => Promise<void>;

  beforeAll(async () => {
    ({ repos, teardown } = await setup());
  });
  afterAll(async () => teardown?.());

  it(`reports provider ${name}`, () => {
    expect(repos.provider).toBe(name);
  });

  it('creates and reads a post with empty relations and a UUID id', async () => {
    const post = await repos.posts.create(newPost());
    expect(post.id).toMatch(/^[0-9a-f-]{36}$/);
    const found = await repos.posts.findById(post.id);
    expect(found).toMatchObject({ id: post.id, status: 'draft', platforms: ['facebook', 'instagram'], history: [], jobs: [] });
    expect(found!.createdAt).toBeInstanceOf(Date);
    expect(await repos.posts.findById(randomUUID())).toBeNull();
  });

  it('updates a post and records approval history newest first', async () => {
    const post = await repos.posts.create(newPost());
    await repos.posts.addEvent(post.id, 'generated', 'asha');
    await new Promise((r) => setTimeout(r, 5));
    await repos.posts.addEvent(post.id, 'approved', 'asha', 'looks good', { caption: post.caption });
    const updated = await repos.posts.update(post.id, { status: 'approved' });
    expect(updated.status).toBe('approved');
    const found = await repos.posts.findById(post.id);
    expect(found!.history.map((h) => h.action)).toEqual(['approved', 'generated']);
    expect(found!.history[0]).toMatchObject({ actor: 'asha', note: 'looks good' });
    const approved = await repos.posts.list({ status: 'approved' });
    expect(approved.some((p) => p.id === post.id)).toBe(true);
    expect(approved.every((p) => p.status === 'approved')).toBe(true);
  });

  it('enforces one job per idempotency key at the database level', async () => {
    const post = await repos.posts.create(newPost());
    const data = { postId: post.id, platform: 'facebook' as const, idempotencyKey: `${post.id}-facebook`, status: 'queued' as const, scheduledAt: null, maxAttempts: 3 };
    const job = await repos.jobs.create(data);
    expect(job).toMatchObject({ status: 'queued', attempts: 0, logs: [], lastError: null });
    const dup = await repos.jobs.create(data).catch((e) => e);
    expect(isDuplicateKeyError(dup)).toBe(true);
    expect((await repos.jobs.findByKey(data.idempotencyKey))!.id).toBe(job.id);
  });

  it('appends job logs in order and counts by status', async () => {
    const before = await repos.jobs.countByStatus();
    const post = await repos.posts.create(newPost());
    const job = await repos.jobs.create({ postId: post.id, platform: 'instagram', idempotencyKey: `${post.id}-instagram`, status: 'queued', scheduledAt: null, maxAttempts: 3 });
    await repos.jobs.update(job.id, { status: 'processing', attempts: 1 }, { level: 'info', message: 'first' });
    const done = await repos.jobs.update(job.id, { status: 'published', externalId: 'x1', publishedAt: new Date() }, { level: 'info', message: 'second' });
    expect(done.status).toBe('published');
    expect((done.logs as { message: string }[]).map((l) => l.message)).toEqual(['first', 'second']);
    const after = await repos.jobs.countByStatus();
    expect(after.published - before.published).toBe(1);
    const listed = (await repos.jobs.list({ status: 'published' })).find((j) => j.id === job.id);
    expect(listed?.post).toMatchObject({ id: post.id, topic: post.topic });
  });

  it('publishes idempotently through the real service', async () => {
    const post = await repos.posts.create(newPost({ status: 'approved' }));
    const q = fakeQueue();
    const service = new PublishingService(repos.posts, repos.jobs, q.queue, 3);
    const first = await service.requestPublish(post.id, { mode: 'now' }, 'asha');
    const second = await service.requestPublish(post.id, { mode: 'now' }, 'asha');
    expect(first.created).toHaveLength(2);
    expect(second.created).toHaveLength(0);
    expect(second.duplicates.map((j) => j.id).sort()).toEqual(first.created.map((j) => j.id).sort());
    expect(q.enqueued).toHaveLength(2);

    const deps = { posts: repos.posts, jobs: repos.jobs, provider: new MockSocialProvider(0) };
    await processPublishJob({ publishJobId: first.created[0]!.id, attempt: 1, maxAttempts: 3 }, deps);
    const again = await processPublishJob({ publishJobId: first.created[0]!.id, attempt: 1, maxAttempts: 3 }, deps);
    expect(again.skipped).toBe(true);
    expect((await repos.posts.findById(post.id))!.jobs.find((j) => j.id === first.created[0]!.id)!.status).toBe('published');
  });

  it('upserts users and manages sessions', async () => {
    const email = `u-${randomUUID().slice(0, 8)}@test.dev`;
    const a = await repos.auth.upsertUser({ email, name: 'Asha', passwordHash: 'h1', role: 'reviewer' });
    const b = await repos.auth.upsertUser({ email, name: 'Ignored', passwordHash: 'h2', role: 'admin' });
    expect(b.id).toBe(a.id);
    expect(b).toMatchObject({ name: 'Asha', passwordHash: 'h2', role: 'reviewer' });
    expect((await repos.auth.findUserByEmail(email))!.id).toBe(a.id);

    const sid = randomUUID().replace(/-/g, '');
    await repos.auth.createSession({ id: sid, userId: a.id, expiresAt: new Date(Date.now() + 60_000) });
    expect((await repos.auth.findSession(sid))?.user.email).toBe(email);
    await repos.auth.deleteSession(sid);
    expect(await repos.auth.findSession(sid)).toBeNull();
  });

  it('builds dashboard stats with a 14-day activity series', async () => {
    const before = await repos.dashboard.stats();
    await repos.posts.create(newPost());
    const after = await repos.dashboard.stats();
    expect(after.totalPosts - before.totalPosts).toBe(1);
    expect(after.posts.draft - before.posts.draft).toBe(1);
    expect(after.activity).toHaveLength(14);
    expect(after.activity.at(-1)!.day).toBe(new Date().toISOString().slice(0, 10));
    expect(after.activity.at(-1)!.created - before.activity.at(-1)!.created).toBe(1);
    expect(after.scheduledPosts).toBe(after.jobs.scheduled);
  });
});
