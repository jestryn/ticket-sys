import type { Knex } from 'knex';
import { db } from '../db/knex.js';

export type CommentRow = {
  id: string;
  ticket_id: string;
  author_user_id: string;
  visibility: 'public' | 'internal';
  body: string;
  created_at: Date;
  deleted_at: Date | null;
  deleted_by_user_id: string | null;
};

export const commentRepository = {
  async create(trx: Knex.Transaction, input: CommentRow): Promise<void> {
    await trx('ticket_comments').insert(input);
  },

  async createMentions(
    trx: Knex.Transaction,
    mentionRows: Array<{ id: string; comment_id: string; mentioned_user_id: string }>,
  ): Promise<void> {
    if (mentionRows.length === 0) {
      return;
    }

    await trx('ticket_comment_mentions').insert(mentionRows).onConflict(['comment_id', 'mentioned_user_id']).ignore();
  },

  async listByTicketId(ticketId: string, includeInternal: boolean): Promise<any[]> {
    const query = db('ticket_comments')
      .join('users', 'ticket_comments.author_user_id', 'users.id')
      .select(
        'ticket_comments.id',
        'ticket_comments.ticket_id',
        'ticket_comments.visibility',
        'ticket_comments.body',
        'ticket_comments.created_at',
        'ticket_comments.deleted_at',
        'users.id as author_user_id',
        'users.email as author_email',
        'users.name as author_name',
      )
      .where('ticket_comments.ticket_id', ticketId)
      .andWhereNull('ticket_comments.deleted_at')
      .orderBy('ticket_comments.created_at', 'asc');

    if (!includeInternal) {
      query.andWhere('ticket_comments.visibility', 'public');
    }

    return query;
  },

  async findById(id: string): Promise<any | undefined> {
    return db('ticket_comments').where({ id }).first();
  },

  async softDelete(
    trx: Knex.Transaction,
    id: string,
    deletedByUserId: string,
  ): Promise<void> {
    await trx('ticket_comments').where({ id }).update({
      deleted_at: new Date(),
      deleted_by_user_id: deletedByUserId,
    });
  },

  async mentionsForComment(commentId: string): Promise<any[]> {
    return db('ticket_comment_mentions')
      .join('users', 'ticket_comment_mentions.mentioned_user_id', 'users.id')
      .select('users.id', 'users.email')
      .where('ticket_comment_mentions.comment_id', commentId);
  },
};
