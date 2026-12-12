import { describe, expect, it } from 'vitest';
import type { Session, User } from '@prisma/client';
import type { AuthRepository, SessionWithUser } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { hashPassword, verifyPassword } from './password.js';

async function setup() {
  const user: User = {
    id: 'u1',
    email: 'demo@postdesk.app',
    name: 'Demo',
    role: 'admin',
    passwordHash: await hashPassword('Demo@12345'),
    createdAt: new Date(),
  };
  const sessions = new Map<string, Session>();
  const repo: AuthRepository = {
    findUserByEmail: async (e) => (e === user.email ? user : null),
    createSession: async (d) => {
      const s = { ...d, userAgent: d.userAgent ?? null, createdAt: new Date() };
      sessions.set(d.id, s);
      return s;
    },
    findSession: async (id) => {
      const s = sessions.get(id);
      return s ? ({ ...s, user } as SessionWithUser) : null;
    },
    deleteSession: async (id) => {
      sessions.delete(id);
    },
    upsertUser: async () => user,
  };
  return { service: new AuthService(repo, 1), sessions };
}

describe('auth', () => {
  it('hashes passwords with a salt and verifies them', async () => {
    const a = await hashPassword('secret-pass');
    expect(a).not.toBe(await hashPassword('secret-pass'));
    expect(await verifyPassword('secret-pass', a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
  });

  it('logs in, stores only a hash of the token, resolves and logs out', async () => {
    const { service, sessions } = await setup();
    const { token, user } = await service.login('Demo@Postdesk.app', 'Demo@12345');
    expect(user.email).toBe('demo@postdesk.app');
    expect(sessions.has(token)).toBe(false); // raw token never stored
    expect((await service.resolve(token))?.id).toBe('u1');
    await service.logout(token);
    expect(await service.resolve(token)).toBeNull();
  });

  it('rejects wrong credentials with one generic message', async () => {
    const { service } = await setup();
    await expect(service.login('demo@postdesk.app', 'nope')).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    await expect(service.login('ghost@x.com', 'nope')).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
  });

  it('treats expired sessions as signed out', async () => {
    const { service, sessions } = await setup();
    const { token } = await service.login('demo@postdesk.app', 'Demo@12345');
    for (const s of sessions.values()) s.expiresAt = new Date(Date.now() - 1);
    expect(await service.resolve(token)).toBeNull();
  });
});
