import { db } from '../db/knex.js';
import { commentRepository } from '../repositories/commentRepository.js';
import { ticketRepository } from '../repositories/ticketRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { enqueueOutboxEvent } from '../repositories/outboxRepository.js';
import { writeAudit } from '../repositories/auditRepository.js';
import { extractMentionEmails } from '../utils/mentions.js';
import { assertTicketAccess, canUseInternalNotes, requireRole } from '../auth/rbac.js';
import { throwBadRequest, throwNotFound } from '../utils/errors.js';
import type { AuthUser } from '../types.js';
import crypto from 'node:crypto';

export const commentService = {
  async create(
    actor: AuthUser,
    ticketId: string,
    input: { visibility: 'public' | 'internal'; body: string },
  ): Promise<{ id: string }> {
    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);

    if (input.visibility === 'internal' && !canUseInternalNotes(actor)) {
      throwBadRequest('Requesters cannot create internal notes');
    }

    if (actor.role === 'requester' && input.visibility !== 'public') {
      throwBadRequest('Requesters can only post public comments');
    }

    const commentId = crypto.randomUUID();
    const now = new Date();

    const mentionEmails = input.visibility === 'public' ? extractMentionEmails(input.body) : [];
    const mentionedUsers = await userRepository.findByEmails(mentionEmails);

    await db.transaction(async (trx) => {
      await commentRepository.create(trx, {
        id: commentId,
        ticket_id: ticketId,
        author_user_id: actor.id,
        visibility: input.visibility,
        body: input.body,
        created_at: now,
        deleted_at: null,
        deleted_by_user_id: null,
      });

      await commentRepository.createMentions(
        trx,
        mentionedUsers.map((user) => ({
          id: crypto.randomUUID(),
          comment_id: commentId,
          mentioned_user_id: user.id,
        })),
      );

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: input.visibility === 'internal' ? 'internal_note.create' : 'comment.create',
        entity_type: 'ticket_comment',
        entity_id: commentId,
        payload_json: {
          ticket_id: ticketId,
          visibility: input.visibility,
          mention_count: mentionedUsers.length,
        },
      });

      const eventType = actor.role === 'requester' ? 'RequesterCommented' : 'DevCommented';
      await enqueueOutboxEvent(trx, {
        eventType,
        entityType: 'ticket_comment',
        entityId: commentId,
        payload: {
          actor_user_id: actor.id,
          ticket_id: ticketId,
          comment_id: commentId,
          visibility: input.visibility,
          excerpt: input.body.slice(0, 200),
        },
      });

      for (const user of mentionedUsers) {
        await enqueueOutboxEvent(trx, {
          eventType: 'Mentioned',
          entityType: 'ticket_comment',
          entityId: commentId,
          payload: {
            actor_user_id: actor.id,
            ticket_id: ticketId,
            comment_id: commentId,
            mentioned_user_id: user.id,
            mentioned_email: user.email,
          },
        });
      }
    });

    return { id: commentId };
  },

  async list(actor: AuthUser, ticketId: string): Promise<any[]> {
    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);

    return commentRepository.listByTicketId(ticketId, canUseInternalNotes(actor));
  },

  async delete(actor: AuthUser, commentId: string): Promise<void> {
    requireRole(actor, 'admin');

    const comment = await commentRepository.findById(commentId);
    if (!comment) {
      throwNotFound('Comment not found');
    }

    if (comment.deleted_at) {
      return;
    }

    await db.transaction(async (trx) => {
      await commentRepository.softDelete(trx, commentId, actor.id);
      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: comment.visibility === 'internal' ? 'internal_note.delete' : 'comment.delete',
        entity_type: 'ticket_comment',
        entity_id: commentId,
        payload_json: {
          ticket_id: comment.ticket_id,
        },
      });
    });
  },
};
