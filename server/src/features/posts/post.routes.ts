import { Router } from 'express';
import { z } from 'zod';
import { postService, publishingService } from '../../container.js';
import { actorOf } from '../../shared/actor.js';
import { ok } from '../../shared/respond.js';
import { validateBody } from '../../shared/validate.js';
import { env } from '../../config/env.js';
import { rateLimit } from '../../shared/rateLimit/rateLimit.middleware.js';
import { editSchema, generateSchema, regenerateSchema, reviewSchema } from './post.schema.js';

const publishSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('now') }),
  z.object({ mode: z.literal('schedule'), scheduledAt: z.coerce.date() }),
]);
const statusQuery = z.enum(['draft', 'approved', 'rejected']).optional();

export const postRouter = Router();

// AI calls cost money and quota: tighter sliding window per user.
const aiLimiter = rateLimit({ name: 'ai', limit: env.AI_RATE_LIMIT_PER_MINUTE, windowMs: 60_000 });

postRouter.get('/', async (req, res) => {
  ok(res, await postService.list(statusQuery.parse(req.query.status || undefined)), 'Posts fetched');
});
postRouter.get('/:id', async (req, res) => {
  ok(res, await postService.get(req.params.id), 'Post fetched');
});
postRouter.post('/generate', aiLimiter, validateBody(generateSchema), async (req, res) => {
  ok(res, await postService.generate(req.body, actorOf(req)), 'Draft generated', 201);
});
postRouter.post('/:id/regenerate', aiLimiter, validateBody(regenerateSchema), async (req, res) => {
  ok(res, await postService.regenerate(req.params.id, req.body.instructions, actorOf(req)), 'Draft regenerated');
});
postRouter.put('/:id', validateBody(editSchema), async (req, res) => {
  ok(res, await postService.edit(req.params.id, req.body, actorOf(req)), 'Post updated, approval reset to draft');
});
postRouter.post('/:id/approve', validateBody(reviewSchema), async (req, res) => {
  ok(res, await postService.approve(req.params.id, actorOf(req), req.body.note), 'Post approved');
});
postRouter.post('/:id/reject', validateBody(reviewSchema), async (req, res) => {
  ok(res, await postService.reject(req.params.id, actorOf(req), req.body.note), 'Post rejected');
});
postRouter.post('/:id/publish', validateBody(publishSchema), async (req, res) => {
  const result = await publishingService.requestPublish(req.params.id, req.body, actorOf(req));
  const message = result.created.length
    ? `${result.created.length} publish job(s) ${req.body.mode === 'schedule' ? 'scheduled' : 'queued'}`
    : 'Already sent to publishing, no duplicate jobs created';
  ok(res, result, message, result.created.length ? 202 : 200);
});
