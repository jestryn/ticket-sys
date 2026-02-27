import fs from 'node:fs/promises';
import { env } from '../config.js';
import { db } from '../db/knex.js';
import { runOutboxBatch } from './outboxWorker.js';
import { runRetentionSweep } from './retentionWorker.js';

async function startWorker(): Promise<void> {
  await fs.mkdir(env.UPLOAD_DIR, { recursive: true });

  let runningOutbox = false;
  let runningRetention = false;

  const runOutbox = async () => {
    if (runningOutbox) {
      return;
    }
    runningOutbox = true;
    try {
      await runOutboxBatch();
    } finally {
      runningOutbox = false;
    }
  };

  const runRetention = async () => {
    if (runningRetention) {
      return;
    }
    runningRetention = true;
    try {
      await runRetentionSweep();
    } finally {
      runningRetention = false;
    }
  };

  await runOutbox();
  await runRetention();

  const outboxInterval = setInterval(runOutbox, 5000);
  const retentionInterval = setInterval(runRetention, 24 * 60 * 60 * 1000);

  const shutdown = async () => {
    clearInterval(outboxInterval);
    clearInterval(retentionInterval);
    await db.destroy();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker().catch(async (error) => {
  console.error('worker_failed', error);
  await db.destroy();
  process.exit(1);
});
