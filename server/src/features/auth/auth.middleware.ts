import type { CookieOptions, RequestHandler } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';
import { authService } from '../../container.js';
import type { PublicUser } from './auth.service.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

export const SESSION_COOKIE = 'pd_session';

export const sessionCookieOptions = (expires?: Date): CookieOptions => ({
  httpOnly: true, // not readable from JS, blocks token theft through XSS
  secure: env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs, blocks CSRF
  path: '/',
  expires,
});

/** Attaches req.user when the session cookie is valid. */
export const loadUser: RequestHandler = async (req, _res, next) => {
  req.user = (await authService.resolve(req.cookies?.[SESSION_COOKIE])) ?? undefined;
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new AppError(401, 'Authentication required'));
  next();
};
