import type { Knex } from 'knex';
import { db } from '../db/knex.js';

export type AttachmentRow = {
  id: string;
  ticket_id: string;
  comment_id: string | null;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  scan_status: 'PendingScan' | 'Clean' | 'Quarantined' | 'Rejected' | 'ScanFailed';
  uploaded_by_user_id: string;
  created_at: Date;
  deleted_at: Date | null;
  deleted_reason: string | null;
};

export const attachmentRepository = {
  async create(trx: Knex.Transaction, row: AttachmentRow): Promise<void> {
    await trx('ticket_attachments').insert(row);
  },

  async findById(id: string): Promise<any | undefined> {
    return db('ticket_attachments')
      .join('tickets', 'ticket_attachments.ticket_id', 'tickets.id')
      .select('ticket_attachments.*', 'tickets.requester_user_id')
      .where('ticket_attachments.id', id)
      .first();
  },

  async findByCommentId(commentId: string): Promise<AttachmentRow[]> {
    return db('ticket_attachments').where({ comment_id: commentId, deleted_at: null });
  },

  async listByTicket(ticketId: string): Promise<any[]> {
    return db('ticket_attachments')
      .join('users', 'ticket_attachments.uploaded_by_user_id', 'users.id')
      .select(
        'ticket_attachments.id',
        'ticket_attachments.ticket_id',
        'ticket_attachments.comment_id',
        'ticket_attachments.original_name',
        'ticket_attachments.mime_type',
        'ticket_attachments.size_bytes',
        'ticket_attachments.scan_status',
        'ticket_attachments.created_at',
        'ticket_attachments.deleted_at',
        'ticket_attachments.deleted_reason',
        'users.email as uploaded_by_email',
      )
      .where('ticket_attachments.ticket_id', ticketId)
      .orderBy('ticket_attachments.created_at', 'desc');
  },

  async markScanStatus(
    trx: Knex.Transaction,
    id: string,
    status: 'PendingScan' | 'Clean' | 'Quarantined' | 'Rejected' | 'ScanFailed',
  ): Promise<void> {
    await trx('ticket_attachments').where({ id }).update({ scan_status: status });
  },

  async findForRetention(cutoff: Date): Promise<AttachmentRow[]> {
    return db('ticket_attachments').whereNull('deleted_at').andWhere('created_at', '<', cutoff);
  },

  async markDeletedByRetention(trx: Knex.Transaction, id: string): Promise<void> {
    await trx('ticket_attachments').where({ id }).update({
      deleted_at: new Date(),
      deleted_reason: 'retention',
    });
  },
};
