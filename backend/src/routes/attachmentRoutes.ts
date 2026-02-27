import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { attachmentService } from '../services/attachmentService.js';
import { requireRequestUser } from '../utils/request.js';
import { throwBadRequest } from '../utils/errors.js';

export async function attachmentRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/tickets/:id/attachments', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);

    const part = await request.file();
    if (!part) {
      throwBadRequest('File is required');
    }

    const bytes = await part.toBuffer();
    const result = await attachmentService.uploadToTicket(actor, params.id, {
      filename: part.filename,
      mimetype: part.mimetype,
      bytes,
    });

    reply.send(result);
  });

  app.post('/api/comments/:id/attachments', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);

    const part = await request.file();
    if (!part) {
      throwBadRequest('File is required');
    }

    const bytes = await part.toBuffer();
    const result = await attachmentService.uploadToComment(actor, params.id, {
      filename: part.filename,
      mimetype: part.mimetype,
      bytes,
    });

    reply.send(result);
  });

  app.get('/api/attachments/:id/download', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const download = await attachmentService.getDownload(actor, params.id);

    reply.header('Content-Disposition', `attachment; filename=\"${download.fileName}\"`);
    reply.type(download.mimeType);
    reply.send(fs.createReadStream(download.filePath));
  });
}
