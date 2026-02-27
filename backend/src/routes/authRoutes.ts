import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authService } from '../services/authService.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/login', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 minute',
      },
    },
    handler: async (request, reply) => {
      const parsed = loginSchema.parse(request.body);
      const user = await authService.login(request, reply, parsed.email, parsed.password);
      reply.send({ user });
    },
  });

  app.post('/api/auth/logout', async (request, reply) => {
    await authService.logout(request, reply);
    reply.send({ ok: true });
  });

  app.get('/api/auth/me', async (request, reply) => {
    const user = await authService.me(request);
    reply.send({ user });
  });
}
