import { Router } from 'express';
import { z } from 'zod';
import { publishingService } from '../../container.js';
import { notFound } from '../../shared/errors.js';
import { prismaPublishJobRepository as jobs } from './publishJob.repository.js';

const statusQuery = z.enum(['queued', 'scheduled', 'processing', 'published', 'failed']).optional();

export const jobRouter = Router();

jobRouter.get('/', async (req, res) => {
  res.json(await jobs.list({ status: statusQuery.parse(req.query.status || undefined) }));
});
jobRouter.get('/:id', async (req, res) => {
  const job = await jobs.findById(req.params.id);
  if (!job) throw notFound('Job');
  res.json(job);
});
jobRouter.post('/:id/retry', async (req, res) => {
  res.json(await publishingService.retry(req.params.id));
});
