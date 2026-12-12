import type { JobStatus, PostStatus, PrismaClient } from '@prisma/client';
import type { JobWithPost, PublishJobRepository } from '../publishing/publishJob.repository.js';

export interface ActivityDay {
  day: string; // YYYY-MM-DD (UTC)
  created: number;
  published: number;
  failed: number;
}

export interface DashboardStats {
  totalPosts: number;
  posts: Record<PostStatus, number>;
  jobs: Record<JobStatus, number>;
  scheduledPosts: number;
  publishedPosts: number;
  failedJobs: number;
  recentJobs: JobWithPost[];
  activity: ActivityDay[];
}

export interface DashboardRepository {
  stats(): Promise<DashboardStats>;
}

export const ACTIVITY_DAYS = 14;

/** The last ACTIVITY_DAYS UTC dates, oldest first. */
export function activityDays(now = new Date()): string[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: ACTIVITY_DAYS }, (_, i) =>
    new Date(today - (ACTIVITY_DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

export function buildStats(
  totalPosts: number,
  posts: Record<PostStatus, number>,
  jobs: Record<JobStatus, number>,
  recentJobs: JobWithPost[],
  activity: ActivityDay[],
): DashboardStats {
  return {
    totalPosts,
    posts,
    jobs,
    scheduledPosts: jobs.scheduled,
    publishedPosts: jobs.published,
    failedJobs: jobs.failed,
    recentJobs,
    activity,
  };
}

export const createPrismaDashboardRepository = (prisma: PrismaClient, jobs: PublishJobRepository): DashboardRepository => ({
  async stats() {
    const days = activityDays();
    const since = new Date(`${days[0]}T00:00:00.000Z`);
    const [totalPosts, byPostStatus, jobCounts, recentJobs, created, published, failed] = await Promise.all([
      prisma.post.count(),
      prisma.post.groupBy({ by: ['status'], _count: { _all: true } }),
      jobs.countByStatus(),
      jobs.list({}).then((j) => j.slice(0, 8)),
      prisma.post.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      prisma.publishJob.findMany({ where: { status: 'published', publishedAt: { gte: since } }, select: { publishedAt: true } }),
      prisma.publishJob.findMany({ where: { status: 'failed', updatedAt: { gte: since } }, select: { updatedAt: true } }),
    ]);
    const posts = { draft: 0, approved: 0, rejected: 0 };
    for (const r of byPostStatus) posts[r.status] = r._count._all;
    return buildStats(
      totalPosts,
      posts,
      jobCounts,
      recentJobs,
      bucketActivity(days, created.map((p) => p.createdAt), published.map((j) => j.publishedAt!), failed.map((j) => j.updatedAt)),
    );
  },
});

/** Counts timestamps per UTC day. Shared by both databases so the numbers match. */
export function bucketActivity(days: string[], created: Date[], published: Date[], failed: Date[]): ActivityDay[] {
  const rows = new Map(days.map((d) => [d, { day: d, created: 0, published: 0, failed: 0 }]));
  const add = (dates: Date[], field: 'created' | 'published' | 'failed') => {
    for (const d of dates) {
      const row = rows.get(d.toISOString().slice(0, 10));
      if (row) row[field]++;
    }
  };
  add(created, 'created');
  add(published, 'published');
  add(failed, 'failed');
  return [...rows.values()];
}
