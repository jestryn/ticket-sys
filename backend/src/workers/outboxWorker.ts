import { addMinutes } from 'date-fns';
import { env } from '../config.js';
import { db } from '../db/knex.js';
import { attachmentRepository } from '../repositories/attachmentRepository.js';
import { outboxRepository } from '../repositories/outboxRepository.js';
import { enqueueOutboxEvent } from '../repositories/outboxRepository.js';
import { writeAudit, writeSystemAudit } from '../repositories/auditRepository.js';
import { dispatchNotification } from './notificationDispatcher.js';

function nextAttemptDate(nextAttemptCount: number): Date {
  const minutes = Math.min(2 ** nextAttemptCount, 60);
  return addMinutes(new Date(), minutes);
}

function randomDelayMs(): number {
  return 1000 + Math.round(Math.random() * 1000);
}

async function processScanRequested(event: any): Promise<void> {
  const payload = event.payload_json as Record<string, any>;
  const attachmentId = String(payload.attachment_id);

  await new Promise((resolve) => setTimeout(resolve, randomDelayMs()));

  await db.transaction(async (trx) => {
    await attachmentRepository.markScanStatus(trx, attachmentId, 'Clean');

    await enqueueOutboxEvent(trx, {
      eventType: 'ScanCompleted',
      entityType: 'attachment',
      entityId: attachmentId,
      payload: {
        attachment_id: attachmentId,
        ticket_id: payload.ticket_id,
        result: 'Clean',
      },
    });

    await writeAudit(trx, {
      actor_user_id: null,
      actor_type: 'system',
      event_type: 'attachment.scan_result',
      entity_type: 'attachment',
      entity_id: attachmentId,
      payload_json: {
        result: 'Clean',
      },
    });
  });
}

async function processSingleEvent(event: any): Promise<void> {
  if (event.event_type === 'ScanRequested') {
    await processScanRequested(event);
    return;
  }

  await dispatchNotification({
    eventType: event.event_type,
    payload: event.payload_json,
  });
}

export async function runOutboxBatch(): Promise<void> {
  const events = await outboxRepository.pollPending(env.OUTBOX_BATCH_SIZE);

  for (const event of events) {
    const locked = await outboxRepository.markSending(event.id);
    if (!locked) {
      continue;
    }

    try {
      await processSingleEvent(event);
      const attemptCount = event.attempt_count + 1;
      await outboxRepository.markSent(event.id, attemptCount);

      await writeSystemAudit({
        event_type: 'outbox.send_success',
        entity_type: event.entity_type,
        entity_id: event.entity_id,
        payload_json: {
          outbox_event_id: event.id,
          event_type: event.event_type,
          attempt_count: attemptCount,
        },
      });
    } catch (error) {
      const attemptCount = event.attempt_count + 1;
      const message = error instanceof Error ? error.message : 'Unknown outbox failure';
      const nextAttemptAt = nextAttemptDate(attemptCount);

      await outboxRepository.markFailure(event.id, message, attemptCount, nextAttemptAt, env.OUTBOX_MAX_ATTEMPTS);

      await writeSystemAudit({
        event_type: 'outbox.send_failure',
        entity_type: event.entity_type,
        entity_id: event.entity_id,
        payload_json: {
          outbox_event_id: event.id,
          event_type: event.event_type,
          attempt_count: attemptCount,
          error: message,
          next_attempt_at: nextAttemptAt.toISOString(),
        },
      });
    }
  }
}
