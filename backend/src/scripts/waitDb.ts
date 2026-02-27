import { db } from '../db/knex.js';

async function waitForDb(maxAttempts = 30, delayMs = 2000): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await db.raw('select 1');
      return;
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

waitForDb()
  .then(async () => {
    await db.destroy();
  })
  .catch(async (error) => {
    console.error('db_not_ready', error);
    await db.destroy();
    process.exit(1);
  });
