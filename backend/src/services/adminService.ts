import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from '../db/knex.js';
import { adminRepository } from '../repositories/adminRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { writeAudit } from '../repositories/auditRepository.js';
import { requireRole } from '../auth/rbac.js';
import { throwNotFound } from '../utils/errors.js';
import type { AuthUser } from '../types.js';
import type { Role } from '../domain.js';

function redactNotificationSettings(row: any) {
  return {
    id: row.id,
    slack_enabled: row.slack_enabled,
    slack_channel_name: row.slack_channel_name,
    email_enabled: row.email_enabled,
    smtp_host: row.smtp_host,
    smtp_port: row.smtp_port,
    smtp_user: row.smtp_user,
    smtp_from: row.smtp_from,
    status_slack_done_blocked_only: row.status_slack_done_blocked_only,
    slack_webhook_configured: Boolean(row.slack_webhook_url),
    smtp_password_configured: Boolean(row.smtp_password),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export const adminService = {
  async listUsers(actor: AuthUser) {
    requireRole(actor, 'admin');
    return userRepository.list();
  },

  async createUser(actor: AuthUser, input: { email: string; name: string; role: Role; password: string }) {
    requireRole(actor, 'admin');
    const id = crypto.randomUUID();
    const hash = await bcrypt.hash(input.password, 12);
    await userRepository.create({
      id,
      email: input.email,
      name: input.name,
      role: input.role,
      password_hash: hash,
    });

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'user.create',
      entity_type: 'user',
      entity_id: id,
      payload_json: {
        email: input.email,
        role: input.role,
      },
    });
  },

  async updateUser(
    actor: AuthUser,
    id: string,
    input: { name?: string; role?: Role; is_active?: boolean },
  ) {
    requireRole(actor, 'admin');
    const user = await userRepository.findById(id);
    if (!user) {
      throwNotFound('User not found');
    }

    await userRepository.update(id, input);

    if (input.role && input.role !== user.role) {
      await writeAudit(db, {
        actor_user_id: actor.id,
        actor_type: 'user',
        event_type: 'user.role_change',
        entity_type: 'user',
        entity_id: id,
        payload_json: {
          from_role: user.role,
          to_role: input.role,
        },
      });
    }
  },

  async resetPassword(actor: AuthUser, id: string, newPassword: string) {
    requireRole(actor, 'admin');
    const user = await userRepository.findById(id);
    if (!user) {
      throwNotFound('User not found');
    }

    const hash = await bcrypt.hash(newPassword, 12);
    await userRepository.resetPassword(id, hash);

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'user.password_reset',
      entity_type: 'user',
      entity_id: id,
      payload_json: {},
    });
  },

  async deactivate(actor: AuthUser, id: string) {
    requireRole(actor, 'admin');
    await userRepository.deactivate(id);
    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'user.deactivate',
      entity_type: 'user',
      entity_id: id,
      payload_json: {},
    });
  },

  async listProjects(actor: AuthUser) {
    requireRole(actor, 'admin');
    return projectRepository.list();
  },

  async createProject(actor: AuthUser, input: { name: string; description?: string | null }) {
    requireRole(actor, 'admin');
    const id = crypto.randomUUID();
    await projectRepository.create({ id, name: input.name, description: input.description ?? null, is_active: true });

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'project.create',
      entity_type: 'project',
      entity_id: id,
      payload_json: {
        name: input.name,
      },
    });
  },

  async updateProject(
    actor: AuthUser,
    id: string,
    input: { name?: string; description?: string | null; is_active?: boolean },
  ) {
    requireRole(actor, 'admin');
    const project = await projectRepository.findById(id);
    if (!project) {
      throwNotFound('Project not found');
    }

    await projectRepository.update(id, input);

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: input.is_active === false ? 'project.deactivate' : 'project.update',
      entity_type: 'project',
      entity_id: id,
      payload_json: input,
    });
  },

  async getNotificationSettings(actor: AuthUser) {
    requireRole(actor, 'admin');
    const row = await adminRepository.getNotificationSettings();
    if (!row) {
      const id = crypto.randomUUID();
      await adminRepository.upsertNotificationSettings(id, {});
      const fresh = await adminRepository.getNotificationSettings();
      return redactNotificationSettings(fresh);
    }
    return redactNotificationSettings(row);
  },

  async updateNotificationSettings(actor: AuthUser, input: any) {
    requireRole(actor, 'admin');
    const existing = await adminRepository.getNotificationSettings();
    const id = existing?.id ?? crypto.randomUUID();

    const nextPayload: any = {
      slack_enabled: input.slack_enabled,
      slack_channel_name: input.slack_channel_name,
      email_enabled: input.email_enabled,
      smtp_host: input.smtp_host,
      smtp_port: input.smtp_port,
      smtp_user: input.smtp_user,
      smtp_from: input.smtp_from === '' ? null : input.smtp_from,
      status_slack_done_blocked_only: input.status_slack_done_blocked_only,
    };

    if (typeof input.slack_webhook_url === 'string' && input.slack_webhook_url.length > 0) {
      nextPayload.slack_webhook_url = input.slack_webhook_url;
    }
    if (typeof input.smtp_password === 'string' && input.smtp_password.length > 0) {
      nextPayload.smtp_password = input.smtp_password;
    }

    Object.keys(nextPayload).forEach((key) => {
      if (nextPayload[key] === undefined) {
        delete nextPayload[key];
      }
    });

    await adminRepository.upsertNotificationSettings(id, nextPayload);

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'notification_settings.update',
      entity_type: 'notification_settings',
      entity_id: id,
      payload_json: {
        ...nextPayload,
        slack_webhook_url: nextPayload.slack_webhook_url ? '[REDACTED]' : undefined,
        smtp_password: nextPayload.smtp_password ? '[REDACTED]' : undefined,
      },
    });

    const row = await adminRepository.getNotificationSettings();
    return redactNotificationSettings(row);
  },

  async listRecipients(actor: AuthUser) {
    requireRole(actor, 'admin');
    return adminRepository.listRecipients();
  },

  async addRecipient(actor: AuthUser, email: string) {
    requireRole(actor, 'admin');
    const id = crypto.randomUUID();
    await adminRepository.addRecipient({ id, email, is_active: true });

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'notification_recipient.add',
      entity_type: 'notification_recipient',
      entity_id: id,
      payload_json: { email },
    });
  },

  async removeRecipient(actor: AuthUser, email: string) {
    requireRole(actor, 'admin');
    const existing = await adminRepository.findRecipientByEmail(email);
    const eventEntityId = existing?.id ?? crypto.randomUUID();
    await adminRepository.deleteRecipient(email);

    await writeAudit(db, {
      actor_user_id: actor.id,
      actor_type: 'user',
      event_type: 'notification_recipient.delete',
      entity_type: 'notification_recipient',
      entity_id: eventEntityId,
      payload_json: { email },
    });
  },

  async listAudit(
    actor: AuthUser,
    page: number,
    pageSize: number,
    sortField = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
  ) {
    requireRole(actor, 'admin');
    return adminRepository.listAudit(page, pageSize, sortField, sortDirection);
  },
};
