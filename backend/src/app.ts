import fastify from 'fastify';
import { registerCorePlugins } from './auth/session.js';
import { AppError } from './utils/errors.js';
import { authRoutes } from './routes/authRoutes.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { ticketRoutes } from './routes/ticketRoutes.js';
import { commentRoutes } from './routes/commentRoutes.js';
import { attachmentRoutes } from './routes/attachmentRoutes.js';
import { devRoutes } from './routes/devRoutes.js';

export async function buildApp() {
  const app = fastify({
    logger: true,
  });

  await registerCorePlugins(app);

  await authRoutes(app);
  await adminRoutes(app);
  await ticketRoutes(app);
  await commentRoutes(app);
  await attachmentRoutes(app);
  await devRoutes(app);

  app.get('/api/health', async () => ({ ok: true }));

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      });
      return;
    }

    if ((error as any).name === 'ZodError') {
      reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: (error as any).issues,
        },
      });
      return;
    }

    reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: null,
      },
    });
  });

  return app;
}
