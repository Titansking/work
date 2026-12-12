import { Router } from 'express';
import { prisma } from '../../shared/prisma.js';
import { ok } from '../../shared/respond.js';
import { prismaPublishJobRepository as jobs } from '../publishing/publishJob.repository.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (_req, res) => {
  const [totalPosts, byPostStatus, jobsByStatus, recentJobs, activity] = await Promise.all([
    prisma.post.count(),
    prisma.post.groupBy({ by: ['status'], _count: { _all: true } }),
    jobs.countByStatus(),
    jobs.list({}).then((j) => j.slice(0, 8)),
    // Last 14 days: drafts created, jobs published, jobs failed (UTC days).
    prisma.$queryRaw<{ day: Date; created: number; published: number; failed: number }[]>`
      SELECT d::date AS day,
        (SELECT COUNT(*)::int FROM "Post" p WHERE p."createdAt"::date = d::date) AS created,
        (SELECT COUNT(*)::int FROM "PublishJob" j WHERE j.status = 'published' AND j."publishedAt"::date = d::date) AS published,
        (SELECT COUNT(*)::int FROM "PublishJob" j WHERE j.status = 'failed' AND j."updatedAt"::date = d::date) AS failed
      FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') d
      ORDER BY day`,
  ]);
  const posts = { draft: 0, approved: 0, rejected: 0 };
  for (const r of byPostStatus) posts[r.status] = r._count._all;
  ok(res, {
    totalPosts,
    posts,
    jobs: jobsByStatus,
    scheduledPosts: jobsByStatus.scheduled,
    publishedPosts: jobsByStatus.published,
    failedJobs: jobsByStatus.failed,
    recentJobs,
    activity: activity.map((a) => ({ ...a, day: a.day.toISOString().slice(0, 10) })),
  }, 'Dashboard stats');
});
