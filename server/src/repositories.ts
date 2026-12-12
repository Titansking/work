import type { Env } from './config/env.js';
import { createPrismaAuthRepository, type AuthRepository } from './features/auth/auth.repository.js';
import { createMongoAuthRepository } from './features/auth/auth.repository.mongo.js';
import { createPrismaDashboardRepository, type DashboardRepository } from './features/dashboard/dashboard.repository.js';
import { createMongoDashboardRepository } from './features/dashboard/dashboard.repository.mongo.js';
import { createPrismaPostRepository, type PostRepository } from './features/posts/post.repository.js';
import { createMongoPostRepository } from './features/posts/post.repository.mongo.js';
import { createPrismaPublishJobRepository, type PublishJobRepository } from './features/publishing/publishJob.repository.js';
import { createMongoPublishJobRepository } from './features/publishing/publishJob.repository.mongo.js';
import { createMongoConnection } from './shared/mongo/connection.js';
import { createPostgresClient } from './shared/postgres/client.js';

export type DbProvider = Env['DB_PROVIDER'];

/** Everything the services need from storage. Services only see these interfaces. */
export interface Repositories {
  readonly provider: DbProvider;
  posts: PostRepository;
  jobs: PublishJobRepository;
  auth: AuthRepository;
  dashboard: DashboardRepository;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
}

type DbConfig = Pick<Env, 'DB_PROVIDER' | 'DATABASE_URL' | 'MONGO_URI'>;

/** Picks the storage implementation from DB_PROVIDER. Nothing connects until connect() is called. */
export function createRepositories(cfg: DbConfig): Repositories {
  if (cfg.DB_PROVIDER === 'mongo') {
    const mongo = createMongoConnection();
    const { models } = mongo;
    const jobs = createMongoPublishJobRepository(models);
    return {
      provider: 'mongo',
      posts: createMongoPostRepository(models),
      jobs,
      auth: createMongoAuthRepository(models),
      dashboard: createMongoDashboardRepository(models, jobs),
      connect: () => mongo.connect(cfg.MONGO_URI!),
      disconnect: () => mongo.disconnect(),
    };
  }

  const prisma = createPostgresClient(cfg.DATABASE_URL);
  const jobs = createPrismaPublishJobRepository(prisma);
  return {
    provider: 'postgres',
    posts: createPrismaPostRepository(prisma),
    jobs,
    auth: createPrismaAuthRepository(prisma),
    dashboard: createPrismaDashboardRepository(prisma, jobs),
    connect: () => prisma.$connect(),
    disconnect: () => prisma.$disconnect(),
  };
}
