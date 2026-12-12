import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { fail } from './respond.js';

export class AppError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what: string) => new AppError(404, `${what} not found`);
export const conflict = (message: string, details?: unknown) => new AppError(409, message, details);

/** Unique-constraint violation from either database: Prisma P2002 or MongoDB E11000. */
export const isDuplicateKeyError = (err: unknown) => {
  const code = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : undefined;
  return code === 'P2002' || code === 11000;
};

export const notFoundRoute: RequestHandler = (req, _res, next) =>
  next(new AppError(404, `Route ${req.method} ${req.path} not found`));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    fail(res, 400, 'Validation failed', err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
    return;
  }
  if (err instanceof AppError) {
    fail(res, err.status, err.message, err.details ?? null);
    return;
  }
  if (err?.name === 'CastError') {
    fail(res, 400, 'Invalid id');
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    fail(res, 400, 'Malformed JSON body');
    return;
  }
  // Prisma: record not found / invalid uuid
  if (err?.code === 'P2025') {
    fail(res, 404, 'Record not found');
    return;
  }
  console.error(err);
  fail(res, 500, 'Internal server error');
};
