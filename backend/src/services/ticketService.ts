import { db } from '../db/knex.js';
import { ticketRepository, type TicketFilters } from '../repositories/ticketRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { attachmentRepository } from '../repositories/attachmentRepository.js';
import { enqueueOutboxEvent } from '../repositories/outboxRepository.js';
import { writeAudit } from '../repositories/auditRepository.js';
import type { AuthUser } from '../types.js';
import type { TicketStatus } from '../domain.js';
import { assertTicketAccess, requireRole } from '../auth/rbac.js';
import { throwBadRequest, throwNotFound } from '../utils/errors.js';
import crypto from 'node:crypto';

const REOPENABLE = new Set<TicketStatus>(['Done', 'Canceled']);

export const ticketService = {
  async createTicket(
    actor: AuthUser,
    input: {
      project_id: string;
      type: string;
      priority: string;
      title: string;
      description: string;
      business_impact_level: string;
      business_impact_detail: string;
      steps_to_reproduce?: string | null;
      expected_behavior?: string | null;
      actual_behavior?: string | null;
      environment?: string | null;
    },
  ): Promise<{ id: string }> {
    const project = await projectRepository.findById(input.project_id);
    if (!project || !project.is_active) {
      throwBadRequest('Project does not exist or is inactive');
    }

    const ticketId = crypto.randomUUID();
    const now = new Date();

    await db.transaction(async (trx) => {
      await ticketRepository.createTicket(trx, {
        id: ticketId,
        project_id: input.project_id,
        type: input.type,
        priority: input.priority,
        title: input.title,
        description: input.description,
        business_impact_level: input.business_impact_level,
        business_impact_detail: input.business_impact_detail,
        steps_to_reproduce: input.steps_to_reproduce ?? null,
        expected_behavior: input.expected_behavior ?? null,
        actual_behavior: input.actual_behavior ?? null,
        environment: input.environment ?? null,
        status: 'Submitted',
        requester_user_id: actor.id,
        created_at: now,
        updated_at: now,
      });

      await ticketRepository.addStatusHistory(trx, {
        id: crypto.randomUUID(),
        ticket_id: ticketId,
        from_status: null,
        to_status: 'Submitted',
        actor_user_id: actor.id,
        created_at: now,
      });

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'ticket.create',
        entity_type: 'ticket',
        entity_id: ticketId,
        payload_json: {
          title: input.title,
          project_id: input.project_id,
          priority: input.priority,
          type: input.type,
        },
      });

      await enqueueOutboxEvent(trx, {
        eventType: 'TicketCreated',
        entityType: 'ticket',
        entityId: ticketId,
        payload: {
          actor_user_id: actor.id,
          ticket_id: ticketId,
          project_id: input.project_id,
          status: 'Submitted',
          title: input.title,
          type: input.type,
          priority: input.priority,
        },
      });
    });

    return { id: ticketId };
  },

  async listTickets(actor: AuthUser, filters: Omit<TicketFilters, 'currentUserId'>) {
    return ticketRepository.list(actor, {
      ...filters,
      currentUserId: actor.id,
    });
  },

  async getTicket(actor: AuthUser, ticketId: string) {
    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);

    const [assignees, history, attachments] = await Promise.all([
      ticketRepository.listAssignees(ticketId),
      ticketRepository.history(ticketId),
      attachmentRepository.listByTicket(ticketId),
    ]);

    return {
      ...ticket,
      assignees,
      history,
      attachments,
    };
  },

  async assignUsers(actor: AuthUser, ticketId: string, userIds: string[]): Promise<void> {
    requireRole(actor, 'dev');

    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    const users = await userRepository.findManyByIds(userIds);
    const validIds = users.map((u) => u.id);

    await db.transaction(async (trx) => {
      await ticketRepository.replaceAssignees(trx, ticketId, validIds);
      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'ticket.assign',
        entity_type: 'ticket',
        entity_id: ticketId,
        payload_json: { user_ids: validIds },
      });
    });
  },

  async changeStatus(actor: AuthUser, ticketId: string, toStatus: TicketStatus): Promise<void> {
    requireRole(actor, 'dev');

    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    if (ticket.status === toStatus) {
      return;
    }

    await db.transaction(async (trx) => {
      await ticketRepository.updateStatus(trx, ticketId, toStatus);
      await ticketRepository.addStatusHistory(trx, {
        id: crypto.randomUUID(),
        ticket_id: ticketId,
        from_status: ticket.status,
        to_status: toStatus,
        actor_user_id: actor.id,
        created_at: new Date(),
      });

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'ticket.status_change',
        entity_type: 'ticket',
        entity_id: ticketId,
        payload_json: {
          from_status: ticket.status,
          to_status: toStatus,
        },
      });

      await enqueueOutboxEvent(trx, {
        eventType: 'StatusChanged',
        entityType: 'ticket',
        entityId: ticketId,
        payload: {
          actor_user_id: actor.id,
          ticket_id: ticketId,
          from_status: ticket.status,
          to_status: toStatus,
        },
      });
    });
  },

  async reopen(actor: AuthUser, ticketId: string): Promise<void> {
    requireRole(actor, 'dev');

    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    if (!REOPENABLE.has(ticket.status)) {
      throwBadRequest('Only Done or Canceled tickets can be reopened');
    }

    await db.transaction(async (trx) => {
      await ticketRepository.updateStatus(trx, ticketId, 'Triaged');
      await ticketRepository.addStatusHistory(trx, {
        id: crypto.randomUUID(),
        ticket_id: ticketId,
        from_status: ticket.status,
        to_status: 'Triaged',
        actor_user_id: actor.id,
        created_at: new Date(),
      });

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'ticket.reopen',
        entity_type: 'ticket',
        entity_id: ticketId,
        payload_json: {
          from_status: ticket.status,
          to_status: 'Triaged',
        },
      });

      await enqueueOutboxEvent(trx, {
        eventType: 'StatusChanged',
        entityType: 'ticket',
        entityId: ticketId,
        payload: {
          actor_user_id: actor.id,
          ticket_id: ticketId,
          from_status: ticket.status,
          to_status: 'Triaged',
          reason: 'reopen',
        },
      });
    });
  },
};
