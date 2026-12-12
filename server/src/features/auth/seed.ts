import { env } from '../../config/env.js';
import type { AuthRepository } from './auth.repository.js';
import { hashPassword } from './password.js';

/** Ensures the demo account from DEMO_EMAIL / DEMO_PASSWORD exists. Safe to run on every boot. */
export async function seedDemoUser(auth: AuthRepository) {
  await auth.upsertUser({
    email: env.DEMO_EMAIL.toLowerCase(),
    name: 'Demo Reviewer',
    passwordHash: await hashPassword(env.DEMO_PASSWORD),
    role: 'admin',
  });
}
