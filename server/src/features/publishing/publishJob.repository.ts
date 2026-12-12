import type { JobStatus, Platform, Prisma, PrismaClient, PublishJob } from '@prisma/client';

export interface JobLog {
  at: string;
  level: 'info' | 'error';
  message: string;
}

export type JobWithPost = Prisma.PublishJobGetPayload<{
  include: { post: { select: { id: true; businessName: true; topic: true; status: true } } };
}>;

export interface PublishJobRepository {
  create(data: {
    postId: string;
    platform: Platform;
    idempotencyKey: string;
    status: JobStatus;
    scheduledAt: Date | null;
    maxAttempts: number;
  }): Promise<PublishJob>;
  findById(id: string): Promise<PublishJob | null>;
  findByKey(key: string): Promise<PublishJob | null>;
  list(filter: { status?: JobStatus }): Promise<JobWithPost[]>;
  update(id: string, data: Prisma.PublishJobUpdateInput, log?: Omit<JobLog, 'at'>): Promise<PublishJob>;
  countByStatus(): Promise<Record<JobStatus, number>>;
}

const postSummary = { post: { select: { id: true, businessName: true, topic: true, status: true } } } as const;

export const emptyJobCounts = (): Record<JobStatus, number> => ({ queued: 0, scheduled: 0, processing: 0, published: 0, failed: 0 });

export const createPrismaPublishJobRepository = (prisma: PrismaClient): PublishJobRepository => ({
  create: (data) => prisma.publishJob.create({ data: { ...data, logs: [] } }),
  findById: (id) => prisma.publishJob.findUnique({ where: { id } }),
  findByKey: (idempotencyKey) => prisma.publishJob.findUnique({ where: { idempotencyKey } }),
  list: ({ status }) =>
    prisma.publishJob.findMany({ where: { status }, include: postSummary, orderBy: { createdAt: 'desc' }, take: 200 }),
  update: async (id, data, log) => {
    if (!log) return prisma.publishJob.update({ where: { id }, data });
    // ponytail: read-modify-write on the JSON log; fine for one worker, move logs to a table if workers scale out.
    const current = await prisma.publishJob.findUniqueOrThrow({ where: { id }, select: { logs: true } });
    const logs = [...((current.logs as unknown as JobLog[]) ?? []), { ...log, at: new Date().toISOString() }];
    return prisma.publishJob.update({ where: { id }, data: { ...data, logs: logs as unknown as Prisma.InputJsonValue } });
  },
  countByStatus: async () => {
    const rows = await prisma.publishJob.groupBy({ by: ['status'], _count: { _all: true } });
    const out = emptyJobCounts();
    for (const r of rows) out[r.status] = r._count._all;
    return out;
  },
});
