import { db } from '../db/knex.js';
import { adminRepository } from '../repositories/adminRepository.js';
import { env } from '../config.js';

type DispatchInput = {
  eventType: string;
  payload: Record<string, any>;
};

function shouldSlackStatus(settings: any, toStatus: string | undefined): boolean {
  if (!settings.slack_enabled || !settings.slack_webhook_url) {
    return false;
  }

  if (!settings.status_slack_done_blocked_only) {
    return true;
  }

  return toStatus === 'Done' || toStatus === 'Blocked';
}

async function loadTicketMetadata(ticketId: string) {
  return db('tickets')
    .join('projects', 'tickets.project_id', 'projects.id')
    .join('users as requester', 'tickets.requester_user_id', 'requester.id')
    .select(
      'tickets.id',
      'tickets.type',
      'tickets.priority',
      'tickets.title',
      'tickets.status',
      'projects.name as project_name',
      'requester.email as requester_email',
    )
    .where('tickets.id', ticketId)
    .first();
}

async function postSlack(webhookUrl: string, text: string): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Slack webhook failed (${response.status}): ${body.slice(0, 300)}`);
  }
}

export async function dispatchNotification(input: DispatchInput): Promise<void> {
  const settings = await adminRepository.getNotificationSettings();
  if (!settings) {
    return;
  }

  if (
    ![
      'TicketCreated',
      'RequesterCommented',
      'DevCommented',
      'StatusChanged',
      'Mentioned',
      'ScanCompleted',
      'RetentionDelete',
    ].includes(input.eventType)
  ) {
    return;
  }

  const ticketId = String(input.payload.ticket_id ?? input.payload.entity_id ?? '');
  const ticket = ticketId ? await loadTicketMetadata(ticketId) : null;

  if (settings.slack_enabled && settings.slack_webhook_url && ticket) {
    if (input.eventType !== 'StatusChanged' || shouldSlackStatus(settings, input.payload.to_status)) {
      const text =
        `Ticket ${ticket.id} | ${ticket.project_name} | ${ticket.type} | ` +
        `${ticket.priority} | ${ticket.title} | ${ticket.status} | ${env.FRONTEND_BASE_URL}/tickets/${ticket.id}`;
      await postSlack(settings.slack_webhook_url, text);
    }
  }

  if (settings.email_enabled) {
    const recipients = await adminRepository.listRecipients();
    const devGroup = recipients.filter((r) => r.is_active).map((r) => r.email);
    const requester = ticket?.requester_email ? [ticket.requester_email] : [];

    if (!settings.smtp_host || !settings.smtp_port || !settings.smtp_from) {
      throw new Error('Email is enabled but SMTP settings are incomplete');
    }

    let targets: string[] = [];
    if (input.eventType === 'TicketCreated' || input.eventType === 'RequesterCommented') {
      targets = devGroup;
    }
    if (input.eventType === 'DevCommented' || input.eventType === 'StatusChanged') {
      targets = requester;
    }
    if (input.eventType === 'Mentioned' && typeof input.payload.mentioned_email === 'string') {
      targets = [String(input.payload.mentioned_email)];
    }

    if (targets.length === 0) {
      return;
    }

    // Prototype behavior: delivery targets and policy are resolved here;
    // transport adapter can be swapped to real SMTP in production.
    return;
  }
}
