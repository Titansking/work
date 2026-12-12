export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Unwraps the API envelope { status, data, message }. */
export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init.headers },
    credentials: 'same-origin',
  });
  const body = (await res.json().catch(() => null)) as { status?: string; data?: unknown; message?: string } | null;
  // Session expired while using the app: go to the login page.
  if (res.status === 401 && !path.startsWith('/auth/') && location.pathname !== '/login') {
    location.assign(`/login`);
  }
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
