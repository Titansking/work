import type { Request } from 'express';

// The signed-in user is the actor recorded in the approval history.
export const actorOf = (req: Request) => req.user?.name ?? 'system';
