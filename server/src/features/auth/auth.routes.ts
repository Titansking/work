import { Router } from 'express';
import { z } from 'zod';
import { authService } from '../../container.js';
import { AppError } from '../../shared/errors.js';
import { rateLimit } from '../../shared/rateLimit/rateLimit.middleware.js';
import { ok } from '../../shared/respond.js';
import { validateBody } from '../../shared/validate.js';
import { SESSION_COOKIE, sessionCookieOptions } from './auth.middleware.js';

const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

export const authRouter = Router();

// Brute-force protection: 10 attempts per 15 minutes per IP.
const loginLimiter = rateLimit({ name: 'login', limit: 10, windowMs: 15 * 60_000, key: (req) => req.ip ?? 'unknown' });

authRouter.post('/login', loginLimiter, validateBody(loginSchema), async (req, res) => {
  const { token, expiresAt, user } = await authService.login(req.body.email, req.body.password, req.header('user-agent'));
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  ok(res, user, 'Signed in');
});

authRouter.post('/logout', async (req, res) => {
  await authService.logout(req.cookies?.[SESSION_COOKIE]);
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  ok(res, null, 'Signed out');
});

authRouter.get('/me', (req, res) => {
  if (!req.user) throw new AppError(401, 'Not signed in');
  ok(res, req.user, 'Current user');
});
