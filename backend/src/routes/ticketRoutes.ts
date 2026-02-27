import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  BUSINESS_IMPACT_LEVELS,
  PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
} from '../domain.js';
import { ticketService } from '../services/ticketService.js';
import { requireRequestUser } from '../utils/request.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { requireRole } from '../auth/rbac.js';

const createTicketSchema = z.object({
  project_id: z.string().uuid(),
  type: z.enum(TICKET_TYPES),
  priority: z.enum(PRIORITIES),
  title: z.string().min(3).max(200),
  description: z.string().min(3),
  business_impact_level: z.enum(BUSINESS_IMPACT_LEVELS),
  business_impact_detail: z.string().min(3),
  steps_to_reproduce: z.string().nullable().optional(),
  expected_behavior: z.string().nullable().optional(),
  actual_behavior: z.string().nullable().optional(),
  environment: z.string().nullable().optional(),
});

const listSchema = z.object({
  status: z.string().optional(),
  project_id: z.string().uuid().optional(),
  type: z.string().optional(),
  priority: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(25),
  sortField: z.string().optional(),
  sortDirection: z.enum(['asc', 'desc']).optional(),
  assignment: z.enum(['all', 'unassigned', 'assignedToMe']).optional(),
});

const assignSchema = z.object({
  user_ids: z.array(z.string().uuid()).default([]),
});

const statusSchema = z.object({
  to_status: z.enum(TICKET_STATUSES),
});

export async function ticketRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/projects', async (request, reply) => {
    await requireRequestUser(request);
    const projects = await projectRepository.list();
    reply.send({ projects: projects.filter((p) => p.is_active) });
  });

  app.get('/api/users', async (request, reply) => {
    const actor = await requireRequestUser(request);
    requireRole(actor, 'dev');
    const users = await userRepository.list();
    reply.send({ users });
  });

  app.post('/api/tickets', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const body = createTicketSchema.parse(request.body);
    const result = await ticketService.createTicket(actor, body);
    reply.send(result);
  });

  app.get('/api/tickets', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const query = listSchema.parse(request.query);
    const result = await ticketService.listTickets(actor, {
      ...query,
      page: query.page,
      pageSize: query.pageSize,
      assignment: query.assignment ?? 'all',
    });
    reply.send(result);
  });

  app.get('/api/tickets/:id', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const ticket = await ticketService.getTicket(actor, params.id);
    reply.send({ ticket });
  });

  app.post('/api/tickets/:id/assign', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = assignSchema.parse(request.body);
    await ticketService.assignUsers(actor, params.id, body.user_ids);
    reply.send({ ok: true });
  });

  app.post('/api/tickets/:id/status', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = statusSchema.parse(request.body);
    await ticketService.changeStatus(actor, params.id, body.to_status);
    reply.send({ ok: true });
  });

  app.post('/api/tickets/:id/reopen', async (request, reply) => {
    const actor = await requireRequestUser(request);
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    await ticketService.reopen(actor, params.id);
    reply.send({ ok: true });
  });
}
