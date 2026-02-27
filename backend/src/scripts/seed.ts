import path from 'node:path';
import { db } from '../db/knex.js';

async function run() {
  const seedsDir = path.resolve(process.cwd(), 'seeds');
  await db.seed.run({ directory: seedsDir, loadExtensions: ['.js'] });
  await db.destroy();
}

run().catch(async (error) => {
  console.error(error);
  await db.destroy();
  process.exit(1);
});
