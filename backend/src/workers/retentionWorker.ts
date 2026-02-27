import fs from 'node:fs/promises';
import path from 'node:path';
import { subDays } from 'date-fns';
import { env } from '../config.js';
import { db } from '../db/knex.js';
import { attachmentRepository } from '../repositories/attachmentRepository.js';
import { enqueueOutboxEvent } from '../repositories/outboxRepository.js';
import { writeAudit } from '../repositories/auditRepository.js';

export async function runRetentionSweep(): Promise<number> {
  const cutoff = subDays(new Date(), 365);
  const rows = await attachmentRepository.findForRetention(cutoff);

  for (const row of rows) {
    const filePath = path.join(env.UPLOAD_DIR, row.stored_name);
    try {
      await fs.unlink(filePath);
    } catch {
      // File may already be missing; mark metadata and continue.
    }

    await db.transaction(async (trx) => {
      await attachmentRepository.markDeletedByRetention(trx, row.id);

      await enqueueOutboxEvent(trx, {
        eventType: 'RetentionDelete',
        entityType: 'attachment',
        entityId: row.id,
        payload: {
          attachment_id: row.id,
          ticket_id: row.ticket_id,
          reason: 'retention',
        },
      });

      await writeAudit(trx, {
        actor_user_id: null,
        actor_type: 'system',
        event_type: 'attachment.retention_delete',
        entity_type: 'attachment',
        entity_id: row.id,
        payload_json: {
          reason: 'retention',
        },
      });
    });
  }

  return rows.length;
}
