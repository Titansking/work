import { createApp } from './app.js';
import { env } from './config/env.js';
import { seedDemoUser } from './features/auth/seed.js';
import { startPublishWorker } from './features/publishing/publish.worker.js';
import { repos } from './container.js';

async function main() {
  await repos.connect();
  console.log(`Database: ${repos.provider}`);
  await seedDemoUser(repos.auth);
  // ponytail: API and worker share one process to fit a single free instance; set RUN_WORKER=false and run worker.ts separately to scale.
  const worker = env.RUN_WORKER ? startPublishWorker() : null;
  const server = createApp().listen(env.PORT, () => console.log(`API listening on :${env.PORT}`));

  const shutdown = async () => {
    server.close();
    await worker?.close();
    await repos.disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
