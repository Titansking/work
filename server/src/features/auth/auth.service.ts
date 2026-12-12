import { createHash, randomBytes } from 'node:crypto';
import type { User } from '@prisma/client';
import { AppError } from '../../shared/errors.js';
import type { AuthRepository } from './auth.repository.js';
import { verifyPassword } from './password.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export const toPublicUser = (u: User): PublicUser => ({ id: u.id, email: u.email, name: u.name, role: u.role });

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export class AuthService {
  private repo: AuthRepository;
  private ttlMs: number;

  constructor(repo: AuthRepository, ttlHours: number) {
    this.repo = repo;
    this.ttlMs = ttlHours * 3600_000;
  }

  /** Returns the raw session token (goes into the cookie only) and the user. */
  async login(email: string, password: string, userAgent?: string) {
    const user = await this.repo.findUserByEmail(email.toLowerCase());
    // Same message for unknown email and wrong password, so accounts cannot be enumerated.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError(401, 'Invalid email or password');
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + this.ttlMs);
    await this.repo.createSession({ id: hashToken(token), userId: user.id, expiresAt, userAgent: userAgent?.slice(0, 200) });
    return { token, expiresAt, user: toPublicUser(user) };
  }

  async resolve(token: string | undefined): Promise<PublicUser | null> {
    if (!token) return null;
    const session = await this.repo.findSession(hashToken(token));
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.repo.deleteSession(session.id);
      return null;
    }
    return toPublicUser(session.user);
  }

  async logout(token: string | undefined) {
    if (token) await this.repo.deleteSession(hashToken(token));
  }
}
