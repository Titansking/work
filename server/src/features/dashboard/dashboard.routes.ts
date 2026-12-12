import { Router } from 'express';
import { repos } from '../../container.js';
import { ok } from '../../shared/respond.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (_req, res) => {
  ok(res, await repos.dashboard.stats(), 'Dashboard stats');
});
