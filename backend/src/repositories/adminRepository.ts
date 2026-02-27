import { db } from '../db/knex.js';

export type NotificationSettingsRow = {
  id: string;
  slack_enabled: boolean;
  slack_webhook_url: string | null;
  slack_channel_name: string | null;
  email_enabled: boolean;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_password: string | null;
  smtp_from: string | null;
  status_slack_done_blocked_only: boolean;
  created_at: Date;
  updated_at: Date;
};

export const adminRepository = {
  async getNotificationSettings(): Promise<NotificationSettingsRow | undefined> {
    return db<NotificationSettingsRow>('notification_settings').first();
  },

  async upsertNotificationSettings(
    id: string,
    payload: Partial<NotificationSettingsRow>,
  ): Promise<void> {
    const existing = await db('notification_settings').where({ id }).first();
    const now = new Date();
    if (!existing) {
      await db('notification_settings').insert({
        id,
        slack_enabled: false,
        slack_webhook_url: null,
        slack_channel_name: null,
        email_enabled: false,
        smtp_host: null,
        smtp_port: null,
        smtp_user: null,
        smtp_password: null,
        smtp_from: null,
        status_slack_done_blocked_only: true,
        created_at: now,
        updated_at: now,
        ...payload,
      });
      return;
    }

    await db('notification_settings').where({ id }).update({ ...payload, updated_at: now });
  },

  async listRecipients(): Promise<Array<{ id: string; email: string; is_active: boolean; created_at: Date }>> {
    return db('notification_recipients').select('*').orderBy('email', 'asc');
  },

  async findRecipientByEmail(email: string): Promise<{ id: string; email: string } | undefined> {
    return db('notification_recipients').select('id', 'email').whereRaw('lower(email) = lower(?)', [email]).first();
  },

  async addRecipient(input: { id: string; email: string; is_active: boolean }): Promise<void> {
    await db('notification_recipients')
      .insert({
        ...input,
        created_at: new Date(),
      })
      .onConflict('email')
      .merge({ is_active: input.is_active });
  },

  async deleteRecipient(email: string): Promise<void> {
    await db('notification_recipients').whereRaw('lower(email) = lower(?)', [email]).delete();
  },

  async listAudit(
    page: number,
    pageSize: number,
    sortField: string,
    sortDirection: 'asc' | 'desc',
  ): Promise<{ rows: any[]; total: number }> {
    const [countRow] = await db('audit_log').count<{ count: string }>('id as count');
    const safeField = ['created_at', 'event_type', 'entity_type', 'actor_type'].includes(sortField)
      ? `audit_log.${sortField}`
      : 'audit_log.created_at';
    const rows = await db('audit_log')
      .leftJoin('users', 'audit_log.actor_user_id', 'users.id')
      .select('audit_log.*', 'users.email as actor_email')
      .orderBy(safeField, sortDirection)
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return {
      rows,
      total: Number(countRow?.count ?? 0),
    };
  },
};
