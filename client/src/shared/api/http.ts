export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const ACTOR_KEY = 'postdesk.reviewer';

export function getReviewer(): string {
  try {
    return localStorage.getItem(ACTOR_KEY) || 'Demo reviewer';
  } catch {
    return 'Demo reviewer';
  }
}

export function setReviewer(name: string) {
  try {
    localStorage.setItem(ACTOR_KEY, name);
  } catch {
    /* storage unavailable, keep default */
  }
}

/** Unwraps the API envelope { status, data, message }. */
export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-actor': getReviewer(), ...init.headers },
  });
  const body = (await res.json().catch(() => null)) as { status?: string; data?: unknown; message?: string } | null;
  if (!res.ok || body?.status !== 'success') {
    const details = body?.data;
    const first =
      Array.isArray(details) && details[0]?.path && details[0]?.message ? ` (${details[0].path}: ${details[0].message})` : '';
    throw new ApiError(res.status, `${body?.message ?? `Request failed (${res.status})`}${first}`, details);
  }
  return body.data as T;
}

export const post = <T>(path: string, body: unknown = {}) =>
  http<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const put = <T>(path: string, body: unknown) => http<T>(path, { method: 'PUT', body: JSON.stringify(body) });
