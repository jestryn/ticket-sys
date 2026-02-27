import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { commentService } from '../services/commentService.js';
import { requireRequestUser } from '../utils/request.js';

const createCommentSchema = z.object({
  visibility: z.enum(['public', 'internal']),
  body: z.string().min(1),
});

export async function commentRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/tickets/:id/comments', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = createCommentSchema.parse(request.body);
    const result = await commentService.create(actor, params.id, body);
    reply.send(result);
  });

  app.get('/api/tickets/:id/comments', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const comments = await commentService.list(actor, params.id);
    reply.send({ comments });
  });

  app.delete('/api/comments/:id', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    await commentService.delete(actor, params.id);
    reply.send({ ok: true });
  });
}
