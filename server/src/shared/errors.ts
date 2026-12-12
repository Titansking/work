import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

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

export const isDuplicateKeyError = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';

export const notFoundRoute: RequestHandler = (req, _res, next) =>
  next(new AppError(404, `Route ${req.method} ${req.path} not found`));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation failed', details: err.issues });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err?.name === 'CastError') {
    res.status(400).json({ error: 'Invalid id' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
