import { Router } from 'express';
import { z } from 'zod';
import { publishingService, repos } from '../../container.js';
import { notFound } from '../../shared/errors.js';
import { ok } from '../../shared/respond.js';

const statusQuery = z.enum(['queued', 'scheduled', 'processing', 'published', 'failed']).optional();

export const jobRouter = Router();

jobRouter.get('/', async (req, res) => {
  ok(res, await repos.jobs.list({ status: statusQuery.parse(req.query.status || undefined) }), 'Jobs fetched');
});
jobRouter.get('/:id', async (req, res) => {
  const job = await repos.jobs.findById(req.params.id);
  if (!job) throw notFound('Job');
  ok(res, job, 'Job fetched');
});
jobRouter.post('/:id/retry', async (req, res) => {
  ok(res, await publishingService.retry(req.params.id), 'Job re-queued', 202);
});
