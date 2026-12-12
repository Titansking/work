import type { Request } from 'express';

// No auth in this demo: the reviewer name is sent by the client and recorded in the audit trail.
export const actorOf = (req: Request) => {
  const name = String(req.header('x-actor') ?? '').trim().slice(0, 60);
  return name || 'demo-reviewer';
};
