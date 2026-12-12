import { Router } from 'express';
import { z } from 'zod';
import { postService, publishingService } from '../../container.js';
import { actorOf } from '../../shared/actor.js';
import { validateBody } from '../../shared/validate.js';
import { editSchema, generateSchema, regenerateSchema, reviewSchema } from './post.schema.js';

const publishSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('now') }),
  z.object({ mode: z.literal('schedule'), scheduledAt: z.coerce.date() }),
]);
const statusQuery = z.enum(['draft', 'approved', 'rejected']).optional();

export const postRouter = Router();

postRouter.get('/', async (req, res) => {
  res.json(await postService.list(statusQuery.parse(req.query.status || undefined)));
});
postRouter.get('/:id', async (req, res) => {
  res.json(await postService.get(req.params.id));
});
postRouter.post('/generate', validateBody(generateSchema), async (req, res) => {
  res.status(201).json(await postService.generate(req.body, actorOf(req)));
});
postRouter.post('/:id/regenerate', validateBody(regenerateSchema), async (req, res) => {
  res.json(await postService.regenerate(req.params.id, req.body.instructions, actorOf(req)));
});
postRouter.put('/:id', validateBody(editSchema), async (req, res) => {
  res.json(await postService.edit(req.params.id, req.body, actorOf(req)));
});
postRouter.post('/:id/approve', validateBody(reviewSchema), async (req, res) => {
  res.json(await postService.approve(req.params.id, actorOf(req), req.body.note));
});
postRouter.post('/:id/reject', validateBody(reviewSchema), async (req, res) => {
  res.json(await postService.reject(req.params.id, actorOf(req), req.body.note));
});
postRouter.post('/:id/publish', validateBody(publishSchema), async (req, res) => {
  const result = await publishingService.requestPublish(req.params.id, req.body, actorOf(req));
  res.status(result.created.length ? 202 : 200).json(result);
});
