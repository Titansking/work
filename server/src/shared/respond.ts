import type { Response } from 'express';

/**
 * Every API response uses one envelope:
 *   success: { status: "success", data: <payload>, message: string }
 *   error:   { status: "error",   data: <details | null>, message: string }
 */
export interface ApiEnvelope<T> {
  status: 'success' | 'error';
  data: T;
  message: string;
}

export const ok = <T>(res: Response, data: T, message = 'OK', code = 200) =>
  res.status(code).json({ status: 'success', data, message } satisfies ApiEnvelope<T>);

export const fail = (res: Response, code: number, message: string, data: unknown = null) =>
  res.status(code).json({ status: 'error', data, message } satisfies ApiEnvelope<unknown>);
