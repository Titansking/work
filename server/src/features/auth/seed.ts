import { env } from '../../config/env.js';
import { prismaAuthRepository } from './auth.repository.js';
import { hashPassword } from './password.js';

/** Ensures the demo account from DEMO_EMAIL / DEMO_PASSWORD exists. Safe to run on every boot. */
export async function seedDemoUser() {
  await prismaAuthRepository.upsertUser({
    email: env.DEMO_EMAIL.toLowerCase(),
    name: 'Demo Reviewer',
    passwordHash: await hashPassword(env.DEMO_PASSWORD),
    role: 'admin',
  });
}
