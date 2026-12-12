import mongoose from 'mongoose';
import { registerModels } from './models.js';

/**
 * MongoDB setup (DB_PROVIDER=mongo).
 *
 * - Schemas and indexes: ./models.ts (unique and TTL indexes are built on connect)
 * - No migrations: collections are created on first write
 *
 * The PostgreSQL counterpart is src/shared/postgres/ plus prisma/.
 */
export function createMongoConnection() {
  const conn = mongoose.createConnection();
  const models = registerModels(conn);
  return {
    models,
    async connect(uri: string) {
      await conn.openUri(uri);
      // Build unique/TTL indexes before serving traffic so idempotency holds from the first request.
      await Promise.all(Object.values(models).map((m) => m.init()));
    },
    disconnect: () => conn.close(),
  };
}
