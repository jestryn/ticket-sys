import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { adminService } from '../services/adminService.js';
import { requireRequestUser } from '../utils/request.js';
import { ROLES } from '../domain.js';

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(ROLES),
  password: z.string().min(8),
});

const updateUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).optional(),
  role: z.enum(ROLES).optional(),
  is_active: z.boolean().optional(),
});

const resetPasswordSchema = z.object({
  new_password: z.string().min(8),
});

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable().optional(),
});

const updateProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

const updateNotificationsSchema = z.object({
  slack_enabled: z.boolean().optional(),
  slack_webhook_url: z.string().url().optional(),
  slack_channel_name: z.string().nullable().optional(),
  email_enabled: z.boolean().optional(),
  smtp_host: z.string().nullable().optional(),
  smtp_port: z.number().int().nullable().optional(),
  smtp_user: z.string().nullable().optional(),
  smtp_password: z.string().optional(),
  smtp_from: z.union([z.string().email(), z.literal(''), z.null()]).optional(),
  status_slack_done_blocked_only: z.boolean().optional(),
});

const recipientSchema = z.object({
  email: z.string().email(),
});

const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(25),
  sortField: z.string().optional(),
  sortDirection: z.enum(['asc', 'desc']).optional(),
});

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/admin/users', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const users = await adminService.listUsers(actor);
    reply.send({ users });
  });

  app.post('/api/admin/users', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = createUserSchema.parse(request.body);
    await adminService.createUser(actor, body);
    reply.send({ ok: true });
  });

  app.put('/api/admin/users', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = updateUserSchema.parse(request.body);
    await adminService.updateUser(actor, body.id, body);
    reply.send({ ok: true });
  });

  app.post('/api/admin/users/:id/reset-password', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = resetPasswordSchema.parse(request.body);
    await adminService.resetPassword(actor, params.id, body.new_password);
    reply.send({ ok: true });
  });

  app.post('/api/admin/users/:id/deactivate', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    await adminService.deactivate(actor, params.id);
    reply.send({ ok: true });
  });

  app.get('/api/admin/projects', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const projects = await adminService.listProjects(actor);
    reply.send({ projects });
  });

  app.post('/api/admin/projects', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = createProjectSchema.parse(request.body);
    await adminService.createProject(actor, body);
    reply.send({ ok: true });
  });

  app.put('/api/admin/projects', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = updateProjectSchema.parse(request.body);
    await adminService.updateProject(actor, body.id, body);
    reply.send({ ok: true });
  });

  app.get('/api/admin/notifications', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const settings = await adminService.getNotificationSettings(actor);
    const recipients = await adminService.listRecipients(actor);
    reply.send({ settings, recipients });
  });

  app.put('/api/admin/notifications', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = updateNotificationsSchema.parse(request.body);
    const settings = await adminService.updateNotificationSettings(actor, body);
    reply.send({ settings });
  });

  app.post('/api/admin/notifications/recipients', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = recipientSchema.parse(request.body);
    await adminService.addRecipient(actor, body.email);
    reply.send({ ok: true });
  });

  app.delete('/api/admin/notifications/recipients', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = recipientSchema.parse(request.body);
    await adminService.removeRecipient(actor, body.email);
    reply.send({ ok: true });
  });

  app.get('/api/admin/audit', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const query = paginationSchema.parse(request.query);
    const result = await adminService.listAudit(
      actor,
      query.page,
      query.pageSize,
      query.sortField,
      query.sortDirection,
    );
    reply.send(result);
  });
}
