import { db } from '../db/knex.js';
import { sha256Hex } from '../utils/crypto.js';
import type { Knex } from 'knex';
import type { OutboxEventType } from '../domain.js';
import crypto from 'node:crypto';

export type OutboxRow = {
  id: string;
  event_type: OutboxEventType;
  entity_type: string;
  entity_id: string;
  payload_json: Record<string, unknown>;
  payload_hash: string;
  status: 'Pending' | 'Sending' | 'Sent' | 'Failed';
  attempt_count: number;
  next_attempt_at: Date;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
};

export async function enqueueOutboxEvent(
  trx: Knex.Transaction,
  input: {
    eventType: OutboxEventType;
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
  },
): Promise<void> {
  const now = new Date();
  const payloadString = JSON.stringify(input.payload);
  const payloadHash = sha256Hex(payloadString);

  await trx('outbox_events')
    .insert({
      id: crypto.randomUUID(),
      event_type: input.eventType,
      entity_type: input.entityType,
      entity_id: input.entityId,
      payload_json: input.payload,
      payload_hash: payloadHash,
      status: 'Pending',
      attempt_count: 0,
      next_attempt_at: now,
      last_error: null,
      created_at: now,
      updated_at: now,
    })
    .onConflict(['event_type', 'entity_type', 'entity_id', 'payload_hash'])
    .ignore();
}

export const outboxRepository = {
  async pollPending(limit: number): Promise<OutboxRow[]> {
    return db<OutboxRow>('outbox_events')
      .whereIn('status', ['Pending'])
      .andWhere('next_attempt_at', '<=', db.fn.now())
      .orderBy('next_attempt_at', 'asc')
      .limit(limit);
  },

  async markSending(id: string): Promise<boolean> {
    const updated = await db('outbox_events')
      .where({ id, status: 'Pending' })
      .update({ status: 'Sending', updated_at: new Date() });
    return updated > 0;
  },

  async markSent(id: string, attemptCount: number): Promise<void> {
    await db('outbox_events')
      .where({ id })
      .update({ status: 'Sent', attempt_count: attemptCount, updated_at: new Date(), last_error: null });
  },

  async markFailure(id: string, error: string, attemptCount: number, nextAttemptAt: Date, maxAttempts: number): Promise<void> {
    const terminal = attemptCount >= maxAttempts;
    await db('outbox_events').where({ id }).update({
      status: terminal ? 'Failed' : 'Pending',
      attempt_count: attemptCount,
      next_attempt_at: nextAttemptAt,
      last_error: error.slice(0, 2000),
      updated_at: new Date(),
    });
  },
};
