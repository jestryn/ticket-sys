import type { FastifyInstance } from 'fastify';
import { requireRequestUser } from '../utils/request.js';
import { devService } from '../services/devService.js';

export async function devRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/dev/dashboard', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const dashboard = await devService.dashboard(actor);
    reply.send(dashboard);
  });
}
