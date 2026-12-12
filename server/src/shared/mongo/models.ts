import { randomUUID } from 'node:crypto';
import { Schema, type Connection } from 'mongoose';

// UUID string ids keep ids identical in shape to the Postgres ones, so the API and UI don't care which database runs.
const id = { type: String, default: () => randomUUID() };
const opts = { versionKey: false as const, timestamps: true };

const postSchema = new Schema(
  {
    _id: id,
    businessName: { type: String, required: true },
    businessDetails: { type: String, required: true },
    topic: { type: String, required: true },
    targetAudience: { type: String, required: true },
    tone: { type: String, required: true, enum: ['professional', 'friendly', 'witty', 'inspirational', 'urgent'] },
    platforms: { type: [String], enum: ['facebook', 'instagram'], required: true },
    caption: { type: String, required: true },
    hashtags: { type: [String], default: [] },
    cta: { type: String, required: true },
    status: { type: String, enum: ['draft', 'approved', 'rejected'], default: 'draft', index: true },
    validation: { type: Schema.Types.Mixed, required: true },
    generationMeta: { type: Schema.Types.Mixed, default: null },
  },
  opts,
);
postSchema.index({ createdAt: -1 });

const approvalEventSchema = new Schema(
  {
    _id: id,
    postId: { type: String, required: true, ref: 'Post' },
    action: { type: String, required: true, enum: ['generated', 'regenerated', 'edited', 'approved', 'rejected', 'publish_requested'] },
    actor: { type: String, required: true },
    note: { type: String, default: null },
    snapshot: { type: Schema.Types.Mixed, default: null },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);
approvalEventSchema.index({ postId: 1, createdAt: -1 });

const publishJobSchema = new Schema(
  {
    _id: id,
    postId: { type: String, required: true, ref: 'Post' },
    platform: { type: String, required: true, enum: ['facebook', 'instagram'] },
    // One publish per post+platform, enforced by unique indexes (same guarantees as Postgres).
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, required: true, enum: ['queued', 'scheduled', 'processing', 'published', 'failed'], index: true },
    scheduledAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, required: true },
    lastError: { type: String, default: null },
    externalId: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    logs: { type: [Schema.Types.Mixed], default: [] },
  },
  opts,
);
publishJobSchema.index({ postId: 1, platform: 1 }, { unique: true });

const userSchema = new Schema(
  {
    _id: id,
    email: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'reviewer'], default: 'reviewer' },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

const sessionSchema = new Schema(
  {
    _id: { type: String, required: true }, // SHA-256 of the cookie token
    userId: { type: String, required: true, ref: 'User', index: true },
    // TTL index: MongoDB deletes expired sessions by itself.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    userAgent: { type: String, default: null },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

export function registerModels(conn: Connection) {
  return {
    Post: conn.model('Post', postSchema),
    ApprovalEvent: conn.model('ApprovalEvent', approvalEventSchema),
    PublishJob: conn.model('PublishJob', publishJobSchema),
    User: conn.model('User', userSchema),
    Session: conn.model('Session', sessionSchema),
  };
}

export type MongoModels = ReturnType<typeof registerModels>;

/** Maps a lean Mongo document to the API shape: `_id` becomes `id`. */
export function toEntity<T>(doc: unknown): T {
  const { _id, ...rest } = doc as { _id: string } & Record<string, unknown>;
  return { id: _id, ...rest } as T;
}
export const toEntityOrNull = <T>(doc: unknown): T | null => (doc ? toEntity<T>(doc) : null);
