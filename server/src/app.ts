import cookieParser from 'cookie-parser';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadUser, requireAuth } from './features/auth/auth.middleware.js';
import { authRouter } from './features/auth/auth.routes.js';
import { dashboardRouter } from './features/dashboard/dashboard.routes.js';
import { llm } from './features/generation/llm.js';
import { postRouter } from './features/posts/post.routes.js';
import { jobRouter } from './features/publishing/publishing.routes.js';
import { errorHandler, notFoundRoute } from './shared/errors.js';
import { ok } from './shared/respond.js';
import { env } from './config/env.js';
import { rateLimit } from './shared/rateLimit/rateLimit.middleware.js';

export function createApp() {
  const app = express();
  // Behind Render's proxy: trust one hop so req.ip and secure cookies work.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', loadUser);
  // Global API limit: sliding 60s window per user (or IP when signed out).
  app.use('/api', rateLimit({ name: 'api', limit: env.RATE_LIMIT_PER_MINUTE, windowMs: 60_000 }));

  app.get('/api/health', (_req, res) => {
    ok(res, { ai: llm ? llm.provider : 'not-configured', publisher: 'mock' }, 'Service healthy');
  });
  app.use('/api/auth', authRouter);
  app.use('/api/posts', requireAuth, postRouter);
  app.use('/api/jobs', requireAuth, jobRouter);
  app.use('/api/dashboard', requireAuth, dashboardRouter);
  app.use('/api', notFoundRoute);

  // Serve the built React app from the same process in production.
  const clientDist = path.resolve(process.cwd(), '../client/dist');
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
