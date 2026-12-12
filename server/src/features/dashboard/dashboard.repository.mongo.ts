import type { PostStatus } from '@prisma/client';
import type { MongoModels } from '../../shared/mongo/models.js';
import type { PublishJobRepository } from '../publishing/publishJob.repository.js';
import { activityDays, bucketActivity, buildStats, type DashboardRepository } from './dashboard.repository.js';

export const createMongoDashboardRepository = (m: MongoModels, jobs: PublishJobRepository): DashboardRepository => ({
  async stats() {
    const days = activityDays();
    const since = new Date(`${days[0]}T00:00:00.000Z`);
    const [totalPosts, byStatus, jobCounts, recentJobs, created, published, failed] = await Promise.all([
      m.Post.countDocuments(),
      m.Post.aggregate<{ _id: PostStatus; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      jobs.countByStatus(),
      jobs.list({}).then((j) => j.slice(0, 8)),
      m.Post.find({ createdAt: { $gte: since } }).select({ createdAt: 1 }).lean(),
      m.PublishJob.find({ status: 'published', publishedAt: { $gte: since } }).select({ publishedAt: 1 }).lean(),
      m.PublishJob.find({ status: 'failed', updatedAt: { $gte: since } }).select({ updatedAt: 1 }).lean(),
    ]);
    const posts = { draft: 0, approved: 0, rejected: 0 };
    for (const r of byStatus) posts[r._id] = r.n;
    return buildStats(
      totalPosts,
      posts,
      jobCounts,
      recentJobs,
      bucketActivity(
        days,
        created.map((p) => (p as unknown as { createdAt: Date }).createdAt),
        published.map((j) => j.publishedAt as Date),
        failed.map((j) => (j as unknown as { updatedAt: Date }).updatedAt),
      ),
    );
  },
});
