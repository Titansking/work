import type { Session, User } from '@prisma/client';
import { toEntity, toEntityOrNull, type MongoModels } from '../../shared/mongo/models.js';
import type { AuthRepository, SessionWithUser } from './auth.repository.js';

export const createMongoAuthRepository = (m: MongoModels): AuthRepository => ({
  findUserByEmail: async (email) => toEntityOrNull<User>(await m.User.findOne({ email }).lean()),
  createSession: async (data) => toEntity<Session>((await m.Session.create({ _id: data.id, ...data, userAgent: data.userAgent ?? null })).toObject()),
  findSession: async (id) => {
    const session = toEntityOrNull<Session>(await m.Session.findById(id).lean());
    if (!session) return null;
    const user = toEntityOrNull<User>(await m.User.findById(session.userId).lean());
    return user ? ({ ...session, user } as SessionWithUser) : null;
  },
  deleteSession: async (id) => {
    await m.Session.deleteOne({ _id: id });
  },
  upsertUser: async (data) =>
    toEntity<User>(
      await m.User.findOneAndUpdate(
        { email: data.email },
        { $set: { passwordHash: data.passwordHash }, $setOnInsert: { email: data.email, name: data.name, role: data.role } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      ).lean(),
    ),
});
