import { env } from './config/env.js';
import { llm } from './features/generation/llm.js';
import { prismaPostRepository } from './features/posts/post.repository.js';
import { PostService } from './features/posts/post.service.js';
import { bullPublishQueue } from './features/publishing/publish.queue.js';
import { prismaPublishJobRepository } from './features/publishing/publishJob.repository.js';
import { PublishingService } from './features/publishing/publishing.service.js';

export const postService = new PostService(prismaPostRepository, llm);
export const publishingService = new PublishingService(
  prismaPostRepository,
  prismaPublishJobRepository,
  bullPublishQueue,
  env.PUBLISH_ATTEMPTS,
);
