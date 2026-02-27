import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(8),
  UPLOAD_DIR: z.string().min(1),
  FRONTEND_BASE_URL: z.string().url(),
  BACKEND_BASE_URL: z.string().url(),
  PORT: z.coerce.number().default(3000),
  SESSION_TTL_HOURS: z.coerce.number().default(24 * 7),
  OUTBOX_BATCH_SIZE: z.coerce.number().default(25),
  OUTBOX_MAX_ATTEMPTS: z.coerce.number().default(8),
});

export const env = envSchema.parse(process.env);
