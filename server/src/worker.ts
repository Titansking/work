import { repos } from './container.js';
import { startPublishWorker } from './features/publishing/publish.worker.js';

// Standalone worker entry for running the queue consumer as its own process.
await repos.connect();
startPublishWorker();
console.log(`Publish worker started (database: ${repos.provider})`);
