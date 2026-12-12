import type { PublishJob } from '@prisma/client';
import { toEntity, toEntityOrNull, type MongoModels } from '../../shared/mongo/models.js';
import { emptyJobCounts, type JobWithPost, type PublishJobRepository } from './publishJob.repository.js';

export const createMongoPublishJobRepository = (m: MongoModels): PublishJobRepository => ({
  create: async (data) => toEntity<PublishJob>((await m.PublishJob.create({ ...data, logs: [] })).toObject()),
  findById: async (id) => toEntityOrNull<PublishJob>(await m.PublishJob.findById(id).lean()),
  findByKey: async (key) => toEntityOrNull<PublishJob>(await m.PublishJob.findOne({ idempotencyKey: key }).lean()),
  list: async ({ status }) => {
    const jobs = await m.PublishJob.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(200).lean();
    const posts = await m.Post.find({ _id: { $in: [...new Set(jobs.map((j) => j.postId))] } })
      .select({ businessName: 1, topic: 1, status: 1 })
      .lean();
    const byId = new Map(posts.map((p) => [p._id, { id: p._id, businessName: p.businessName, topic: p.topic, status: p.status }]));
    return jobs.map((j) => ({ ...toEntity<PublishJob>(j), post: byId.get(j.postId)! }) as JobWithPost);
  },
  update: async (id, data, log) => {
    // Atomic append of the log line ($push), unlike the read-modify-write needed for a Postgres JSON column.
    const doc = await m.PublishJob.findByIdAndUpdate(
      id,
      { $set: data, ...(log ? { $push: { logs: { ...log, at: new Date().toISOString() } } } : {}) },
      { returnDocument: 'after' },
    ).lean();
    if (!doc) throw Object.assign(new Error('Job not found'), { code: 'P2025' });
    return toEntity<PublishJob>(doc);
  },
  countByStatus: async () => {
    const rows = await m.PublishJob.aggregate<{ _id: keyof ReturnType<typeof emptyJobCounts>; n: number }>([
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]);
    const out = emptyJobCounts();
    for (const r of rows) out[r._id] = r.n;
    return out;
  },
});
