import type { ApprovalAction, Post, PostStatus, Prisma } from '@prisma/client';
import { prisma } from '../../shared/prisma.js';

export type PostWithRelations = Prisma.PostGetPayload<{ include: { history: true; jobs: true } }>;

export interface PostRepository {
  create(data: Prisma.PostCreateInput): Promise<Post>;
  findById(id: string): Promise<PostWithRelations | null>;
  list(filter: { status?: PostStatus }): Promise<PostWithRelations[]>;
  update(id: string, data: Prisma.PostUpdateInput): Promise<Post>;
  addEvent(postId: string, action: ApprovalAction, actor: string, note?: string, snapshot?: unknown): Promise<void>;
}

const include = {
  history: { orderBy: { createdAt: 'desc' } },
  jobs: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.PostInclude;

export const prismaPostRepository: PostRepository = {
  create: (data) => prisma.post.create({ data }),
  findById: (id) => prisma.post.findUnique({ where: { id }, include }),
  list: ({ status }) => prisma.post.findMany({ where: { status }, include, orderBy: { createdAt: 'desc' }, take: 200 }),
  update: (id, data) => prisma.post.update({ where: { id }, data }),
  addEvent: async (postId, action, actor, note, snapshot) => {
    await prisma.approvalEvent.create({
      data: { postId, action, actor, note, snapshot: snapshot as Prisma.InputJsonValue | undefined },
    });
  },
};
