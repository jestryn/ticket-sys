import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from '../db/knex.js';
import { env } from '../config.js';
import { attachmentRepository } from '../repositories/attachmentRepository.js';
import { commentRepository } from '../repositories/commentRepository.js';
import { ticketRepository } from '../repositories/ticketRepository.js';
import { enqueueOutboxEvent } from '../repositories/outboxRepository.js';
import { writeAudit } from '../repositories/auditRepository.js';
import { sha256Hex } from '../utils/crypto.js';
import { assertTicketAccess } from '../auth/rbac.js';
import { throwBadRequest, throwNotFound } from '../utils/errors.js';
import type { AuthUser } from '../types.js';

const ALLOWED_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'csv',
  'json',
  'log',
]);

function extensionFromFilename(filename: string): string {
  const ext = path.extname(filename || '').replace('.', '').toLowerCase();
  return ext;
}

async function ensureUploadDir(): Promise<void> {
  await fs.mkdir(env.UPLOAD_DIR, { recursive: true });
}

function buildStoredFilename(originalName: string): string {
  const ext = extensionFromFilename(originalName);
  return ext ? `${crypto.randomUUID()}.${ext}` : crypto.randomUUID();
}

function normalizeMimeType(value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    return 'application/octet-stream';
  }
  return value;
}

async function storeAttachmentFile(
  originalName: string,
  mimeType: string,
  bytes: Buffer,
): Promise<{ storedName: string; sha256: string; fullPath: string; sizeBytes: number; mimeType: string }> {
  const ext = extensionFromFilename(originalName);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throwBadRequest('File extension is not allowed');
  }

  if (bytes.byteLength > 10 * 1024 * 1024) {
    throwBadRequest('Attachment exceeds 10 MB limit');
  }

  await ensureUploadDir();
  const storedName = buildStoredFilename(originalName);
  const fullPath = path.join(env.UPLOAD_DIR, storedName);

  await fs.writeFile(fullPath, bytes);

  return {
    storedName,
    fullPath,
    sha256: sha256Hex(bytes),
    sizeBytes: bytes.byteLength,
    mimeType: normalizeMimeType(mimeType),
  };
}

export const attachmentService = {
  async uploadToTicket(
    actor: AuthUser,
    ticketId: string,
    fileInput: { filename: string; mimetype?: string; bytes: Buffer },
  ): Promise<{ id: string }> {
    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);

    const stored = await storeAttachmentFile(fileInput.filename, fileInput.mimetype, fileInput.bytes);
    const attachmentId = crypto.randomUUID();

    await db.transaction(async (trx) => {
      await attachmentRepository.create(trx, {
        id: attachmentId,
        ticket_id: ticketId,
        comment_id: null,
        original_name: fileInput.filename,
        stored_name: stored.storedName,
        mime_type: stored.mimeType,
        size_bytes: stored.sizeBytes,
        sha256: stored.sha256,
        scan_status: 'PendingScan',
        uploaded_by_user_id: actor.id,
        created_at: new Date(),
        deleted_at: null,
        deleted_reason: null,
      });

      await enqueueOutboxEvent(trx, {
        eventType: 'ScanRequested',
        entityType: 'attachment',
        entityId: attachmentId,
        payload: {
          attachment_id: attachmentId,
          ticket_id: ticketId,
          stored_name: stored.storedName,
        },
      });

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'attachment.upload',
        entity_type: 'attachment',
        entity_id: attachmentId,
        payload_json: {
          ticket_id: ticketId,
          comment_id: null,
          original_name: fileInput.filename,
          mime_type: stored.mimeType,
          size_bytes: stored.sizeBytes,
        },
      });
    });

    return { id: attachmentId };
  },

  async uploadToComment(
    actor: AuthUser,
    commentId: string,
    fileInput: { filename: string; mimetype?: string; bytes: Buffer },
  ): Promise<{ id: string }> {
    const comment = await commentRepository.findById(commentId);
    if (!comment) {
      throwNotFound('Comment not found');
    }

    const ticket = await ticketRepository.findById(comment.ticket_id);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);

    const stored = await storeAttachmentFile(fileInput.filename, fileInput.mimetype, fileInput.bytes);
    const attachmentId = crypto.randomUUID();

    await db.transaction(async (trx) => {
      await attachmentRepository.create(trx, {
        id: attachmentId,
        ticket_id: comment.ticket_id,
        comment_id: commentId,
        original_name: fileInput.filename,
        stored_name: stored.storedName,
        mime_type: stored.mimeType,
        size_bytes: stored.sizeBytes,
        sha256: stored.sha256,
        scan_status: 'PendingScan',
        uploaded_by_user_id: actor.id,
        created_at: new Date(),
        deleted_at: null,
        deleted_reason: null,
      });

      await enqueueOutboxEvent(trx, {
        eventType: 'ScanRequested',
        entityType: 'attachment',
        entityId: attachmentId,
        payload: {
          attachment_id: attachmentId,
          ticket_id: comment.ticket_id,
          comment_id: commentId,
          stored_name: stored.storedName,
        },
      });

      await writeAudit(trx, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'attachment.upload',
        entity_type: 'attachment',
        entity_id: attachmentId,
        payload_json: {
          ticket_id: comment.ticket_id,
          comment_id: commentId,
          original_name: fileInput.filename,
          mime_type: stored.mimeType,
          size_bytes: stored.sizeBytes,
        },
      });
    });

    return { id: attachmentId };
  },

  async listForTicket(actor: AuthUser, ticketId: string): Promise<any[]> {
    const ticket = await ticketRepository.findById(ticketId);
    if (!ticket) {
      throwNotFound('Ticket not found');
    }

    assertTicketAccess(actor, ticket.requester_user_id);
    return attachmentRepository.listByTicket(ticketId);
  },

  async getDownload(actor: AuthUser, attachmentId: string): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const attachment = await attachmentRepository.findById(attachmentId);
    if (!attachment || attachment.deleted_at) {
      throwNotFound('Attachment not found');
    }

    if (attachment.scan_status !== 'Clean') {
      throwBadRequest('Attachment is not available for download until scan is Clean');
    }

    assertTicketAccess(actor, attachment.requester_user_id);

    const fullPath = path.join(env.UPLOAD_DIR, attachment.stored_name);
    try {
      await fs.stat(fullPath);
    } catch {
      throwNotFound('Attachment file is missing');
    }

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'attachment.download',
      entity_type: 'attachment',
      entity_id: attachment.id,
      payload_json: {
        ticket_id: attachment.ticket_id,
      },
    });

    return {
      filePath: fullPath,
      fileName: attachment.original_name,
      mimeType: attachment.mime_type,
    };
  },
};
