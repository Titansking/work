import { Router } from 'express';
import { prisma } from '../../shared/prisma.js';
import { ok } from '../../shared/respond.js';
import { prismaPublishJobRepository as jobs } from '../publishing/publishJob.repository.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (_req, res) => {
  const [totalPosts, byPostStatus, jobsByStatus, recentJobs] = await Promise.all([
    prisma.post.count(),
    prisma.post.groupBy({ by: ['status'], _count: { _all: true } }),
    jobs.countByStatus(),
    jobs.list({}).then((j) => j.slice(0, 8)),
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
  }, 'Dashboard stats');
});
