import fs from 'node:fs/promises';
import { env } from './config.js';
import { db } from './db/knex.js';
import { buildApp } from './app.js';

async function start() {
  await fs.mkdir(env.UPLOAD_DIR, { recursive: true });

  const app = await buildApp();
  await app.listen({ host: '0.0.0.0', port: env.PORT });

  const shutdown = async () => {
    await app.close();
    await db.destroy();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async (error) => {
  console.error(error);
  await db.destroy();
  process.exit(1);
});
