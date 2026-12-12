import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { dashboardRouter } from './features/dashboard/dashboard.routes.js';
import { llm } from './features/generation/llm.js';
import { postRouter } from './features/posts/post.routes.js';
import { jobRouter } from './features/publishing/publishing.routes.js';
import { errorHandler, notFoundRoute } from './shared/errors.js';
import { ok } from './shared/respond.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    ok(res, { ai: llm ? llm.provider : 'not-configured', publisher: 'mock' }, 'Service healthy');
  });
  app.use('/api/posts', postRouter);
  app.use('/api/jobs', jobRouter);
  app.use('/api/dashboard', dashboardRouter);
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
