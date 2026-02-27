export const ROLES = ['requester', 'dev', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const TICKET_TYPES = [
  'Bug',
  'Feature Request',
  'General Request',
  'Access Request',
  'Incident',
  'Other',
] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export const PRIORITIES = ['P1', 'P2', 'P3', 'P4'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const BUSINESS_IMPACT_LEVELS = ['Low', 'Medium', 'High'] as const;
export type BusinessImpactLevel = (typeof BUSINESS_IMPACT_LEVELS)[number];

export const TICKET_STATUSES = [
  'Submitted',
  'Triaged',
  'In Progress',
  'Waiting on Requester',
  'Blocked',
  'Done',
  'Canceled',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const COMMENT_VISIBILITIES = ['public', 'internal'] as const;
export type CommentVisibility = (typeof COMMENT_VISIBILITIES)[number];

export const ATTACHMENT_SCAN_STATUSES = [
  'PendingScan',
  'Clean',
  'Quarantined',
  'Rejected',
  'ScanFailed',
] as const;
export type AttachmentScanStatus = (typeof ATTACHMENT_SCAN_STATUSES)[number];

export const OUTBOX_EVENT_TYPES = [
  'TicketCreated',
  'RequesterCommented',
  'DevCommented',
  'StatusChanged',
  'Mentioned',
  'ScanRequested',
  'ScanCompleted',
  'RetentionDelete',
] as const;
export type OutboxEventType = (typeof OUTBOX_EVENT_TYPES)[number];

export const OUTBOX_STATUSES = ['Pending', 'Sending', 'Sent', 'Failed'] as const;
export type OutboxStatus = (typeof OUTBOX_STATUSES)[number];
