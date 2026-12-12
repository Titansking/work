import type { ApprovalEvent, Post, PublishJob } from '@prisma/client';
import { toEntity, toEntityOrNull, type MongoModels } from '../../shared/mongo/models.js';
import type { PostRepository, PostWithRelations } from './post.repository.js';

export const createMongoPostRepository = (m: MongoModels): PostRepository => {
  async function withRelations(posts: Post[]): Promise<PostWithRelations[]> {
    const ids = posts.map((p) => p.id);
    const [events, jobs] = await Promise.all([
      m.ApprovalEvent.find({ postId: { $in: ids } }).sort({ createdAt: -1 }).lean(),
      m.PublishJob.find({ postId: { $in: ids } }).sort({ createdAt: 1 }).lean(),
    ]);
    return posts.map((p) => ({
      ...p,
      history: events.filter((e) => e.postId === p.id).map((e) => toEntity<ApprovalEvent>(e)),
      jobs: jobs.filter((j) => j.postId === p.id).map((j) => toEntity<PublishJob>(j)),
    }));
  }

  return {
    // Services pass plain values (no Prisma nested writes), so the input maps 1:1 to the document.
    create: async (data) => toEntity<Post>((await new m.Post(data as Record<string, unknown>).save()).toObject()),
    findById: async (id) => {
      const post = toEntityOrNull<Post>(await m.Post.findById(id).lean());
      return post ? (await withRelations([post]))[0]! : null;
    },
    list: async ({ status }) => {
      const docs = await m.Post.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(200).lean();
      return withRelations(docs.map((d) => toEntity<Post>(d)));
    },
    update: async (id, data) => {
      const doc = await m.Post.findByIdAndUpdate(id, { $set: data }, { returnDocument: 'after', runValidators: true }).lean();
      if (!doc) throw Object.assign(new Error('Post not found'), { code: 'P2025' });
      return toEntity<Post>(doc);
    },
    addEvent: async (postId, action, actor, note, snapshot) => {
      await m.ApprovalEvent.create({ postId, action, actor, note: note ?? null, snapshot: snapshot ?? null });
    },
  };
};
