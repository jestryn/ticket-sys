import type { Knex } from 'knex';
import { db } from '../db/knex.js';
import crypto from 'node:crypto';

export async function writeAudit(
  trxOrDb: Knex | Knex.Transaction,
  input: {
    actor_user_id: string | null;
    actor_type: 'user' | 'system';
    event_type: string;
    entity_type: string;
    entity_id: string;
    payload_json: Record<string, unknown>;
  },
): Promise<void> {
  await trxOrDb('audit_log').insert({
    id: crypto.randomUUID(),
    actor_user_id: input.actor_user_id,
    actor_type: input.actor_type,
    event_type: input.event_type,
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    payload_json: input.payload_json,
    created_at: new Date(),
  });
}

export async function writeSystemAudit(
  input: {
    event_type: string;
    entity_type: string;
    entity_id: string;
    payload_json: Record<string, unknown>;
  },
): Promise<void> {
  await writeAudit(db, {
    actor_user_id: null,
    actor_type: 'system',
    ...input,
  });
}
