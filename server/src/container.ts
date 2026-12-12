import { env } from './config/env.js';
import { AuthService } from './features/auth/auth.service.js';
import { llm } from './features/generation/llm.js';
import { PostService } from './features/posts/post.service.js';
import { bullPublishQueue } from './features/publishing/publish.queue.js';
import { PublishingService } from './features/publishing/publishing.service.js';
import { createRepositories } from './repositories.js';

// DB_PROVIDER=postgres|mongo selects the storage; everything below is the same for both.
export const repos = createRepositories(env);

export const postService = new PostService(repos.posts, llm);
export const publishingService = new PublishingService(repos.posts, repos.jobs, bullPublishQueue, env.PUBLISH_ATTEMPTS);
export const authService = new AuthService(repos.auth, env.SESSION_TTL_HOURS);
