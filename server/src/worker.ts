import { startPublishWorker } from './features/publishing/publish.worker.js';

// Standalone worker entry for running the queue consumer as its own process.
startPublishWorker();
console.log('Publish worker started');
