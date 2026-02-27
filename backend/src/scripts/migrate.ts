import path from 'node:path';
import { db } from '../db/knex.js';

async function run() {
  const migrationsDir = path.resolve(process.cwd(), 'migrations');
  await db.migrate.latest({ directory: migrationsDir, loadExtensions: ['.js'] });
  await db.destroy();
}

run().catch(async (error) => {
  console.error(error);
  await db.destroy();
  process.exit(1);
});
