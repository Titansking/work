import type { Session, User } from '@prisma/client';
import { prisma } from '../../shared/prisma.js';

export type SessionWithUser = Session & { user: User };

export interface AuthRepository {
  findUserByEmail(email: string): Promise<User | null>;
  createSession(data: { id: string; userId: string; expiresAt: Date; userAgent?: string }): Promise<Session>;
  findSession(id: string): Promise<SessionWithUser | null>;
  deleteSession(id: string): Promise<void>;
  upsertUser(data: { email: string; name: string; passwordHash: string; role: 'admin' | 'reviewer' }): Promise<User>;
}

export const prismaAuthRepository: AuthRepository = {
  findUserByEmail: (email) => prisma.user.findUnique({ where: { email } }),
  createSession: (data) => prisma.session.create({ data }),
  findSession: (id) => prisma.session.findUnique({ where: { id }, include: { user: true } }),
  deleteSession: async (id) => {
    await prisma.session.deleteMany({ where: { id } });
  },
  upsertUser: (data) =>
    prisma.user.upsert({ where: { email: data.email }, update: { passwordHash: data.passwordHash }, create: data }),
};
