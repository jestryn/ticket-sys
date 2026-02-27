const ROLES = ['requester', 'dev', 'admin'];
const TICKET_TYPES = [
  'Bug',
  'Feature Request',
  'General Request',
  'Access Request',
  'Incident',
  'Other',
];
const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];
const BUSINESS_IMPACT_LEVELS = ['Low', 'Medium', 'High'];
const TICKET_STATUSES = [
  'Submitted',
  'Triaged',
  'In Progress',
  'Waiting on Requester',
  'Blocked',
  'Done',
  'Canceled',
];
const COMMENT_VIS = ['public', 'internal'];
const SCAN_STATUSES = ['PendingScan', 'Clean', 'Quarantined', 'Rejected', 'ScanFailed'];
const OUTBOX_EVENTS = [
  'TicketCreated',
  'RequesterCommented',
  'DevCommented',
  'StatusChanged',
  'Mentioned',
  'ScanRequested',
  'ScanCompleted',
  'RetentionDelete',
];
const OUTBOX_STATUS = ['Pending', 'Sending', 'Sent', 'Failed'];

function checkIn(column, values) {
  return `${column} in (${values.map((v) => `'${v.replace("'", "''")}'`).join(',')})`;
}

export async function up(knex) {
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary();
    table.text('email').notNullable().unique();
    table.text('name').notNullable();
    table.text('role').notNullable();
    table.text('password_hash').notNullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(`alter table users add constraint users_role_check check (${checkIn('role', ROLES)})`);

  await knex.schema.createTable('sessions', (table) => {
    table.uuid('id').primary();
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.text('session_token').notNullable().unique();
    table.timestamp('created_at', { useTz: true }).notNullable();
    table.timestamp('expires_at', { useTz: true }).notNullable();
    table.timestamp('last_seen_at', { useTz: true }).notNullable();
  });

  await knex.schema.createTable('projects', (table) => {
    table.uuid('id').primary();
    table.text('name').notNullable().unique();
    table.text('description').nullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('tickets', (table) => {
    table.uuid('id').primary();
    table.uuid('project_id').notNullable().references('id').inTable('projects');
    table.text('type').notNullable();
    table.text('priority').notNullable();
    table.text('title').notNullable();
    table.text('description').notNullable();
    table.text('business_impact_level').notNullable();
    table.text('business_impact_detail').notNullable();
    table.text('steps_to_reproduce').nullable();
    table.text('expected_behavior').nullable();
    table.text('actual_behavior').nullable();
    table.text('environment').nullable();
    table.text('status').notNullable();
    table.uuid('requester_user_id').notNullable().references('id').inTable('users');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(`alter table tickets add constraint tickets_type_check check (${checkIn('type', TICKET_TYPES)})`);
  await knex.raw(
    `alter table tickets add constraint tickets_priority_check check (${checkIn('priority', PRIORITIES)})`,
  );
  await knex.raw(
    `alter table tickets add constraint tickets_impact_check check (${checkIn('business_impact_level', BUSINESS_IMPACT_LEVELS)})`,
  );
  await knex.raw(
    `alter table tickets add constraint tickets_status_check check (${checkIn('status', TICKET_STATUSES)})`,
  );
  await knex.schema.alterTable('tickets', (table) => {
    table.index(['requester_user_id']);
    table.index(['status']);
    table.index(['project_id']);
    table.index(['updated_at']);
  });

  await knex.schema.createTable('ticket_assignees', (table) => {
    table.uuid('ticket_id').notNullable().references('id').inTable('tickets').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['ticket_id', 'user_id']);
    table.index(['user_id']);
  });

  await knex.schema.createTable('ticket_status_history', (table) => {
    table.uuid('id').primary();
    table.uuid('ticket_id').notNullable().references('id').inTable('tickets').onDelete('CASCADE');
    table.text('from_status').nullable();
    table.text('to_status').notNullable();
    table.uuid('actor_user_id').notNullable().references('id').inTable('users');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['ticket_id', 'created_at']);
  });

  await knex.schema.createTable('ticket_comments', (table) => {
    table.uuid('id').primary();
    table.uuid('ticket_id').notNullable().references('id').inTable('tickets').onDelete('CASCADE');
    table.uuid('author_user_id').notNullable().references('id').inTable('users');
    table.text('visibility').notNullable();
    table.text('body').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('deleted_at', { useTz: true }).nullable();
    table.uuid('deleted_by_user_id').nullable().references('id').inTable('users');
    table.index(['ticket_id', 'created_at']);
  });
  await knex.raw(
    `alter table ticket_comments add constraint ticket_comments_vis_check check (${checkIn('visibility', COMMENT_VIS)})`,
  );

  await knex.schema.createTable('ticket_comment_mentions', (table) => {
    table.uuid('id').primary();
    table.uuid('comment_id').notNullable().references('id').inTable('ticket_comments').onDelete('CASCADE');
    table.uuid('mentioned_user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.unique(['comment_id', 'mentioned_user_id']);
    table.index(['mentioned_user_id']);
  });

  await knex.schema.createTable('ticket_attachments', (table) => {
    table.uuid('id').primary();
    table.uuid('ticket_id').notNullable().references('id').inTable('tickets').onDelete('CASCADE');
    table.uuid('comment_id').nullable().references('id').inTable('ticket_comments').onDelete('SET NULL');
    table.text('original_name').notNullable();
    table.text('stored_name').notNullable();
    table.text('mime_type').notNullable();
    table.integer('size_bytes').notNullable();
    table.text('sha256').notNullable();
    table.text('scan_status').notNullable();
    table.uuid('uploaded_by_user_id').notNullable().references('id').inTable('users');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('deleted_at', { useTz: true }).nullable();
    table.text('deleted_reason').nullable();
    table.index(['ticket_id']);
    table.index(['comment_id']);
    table.index(['scan_status']);
    table.index(['created_at']);
  });
  await knex.raw(
    `alter table ticket_attachments add constraint ticket_attachments_scan_check check (${checkIn('scan_status', SCAN_STATUSES)})`,
  );

  await knex.schema.createTable('notification_settings', (table) => {
    table.uuid('id').primary();
    table.boolean('slack_enabled').notNullable().defaultTo(false);
    table.text('slack_webhook_url').nullable();
    table.text('slack_channel_name').nullable();
    table.boolean('email_enabled').notNullable().defaultTo(false);
    table.text('smtp_host').nullable();
    table.integer('smtp_port').nullable();
    table.text('smtp_user').nullable();
    table.text('smtp_password').nullable();
    table.text('smtp_from').nullable();
    table.boolean('status_slack_done_blocked_only').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('notification_recipients', (table) => {
    table.uuid('id').primary();
    table.text('email').notNullable().unique();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('outbox_events', (table) => {
    table.uuid('id').primary();
    table.text('event_type').notNullable();
    table.text('entity_type').notNullable();
    table.uuid('entity_id').notNullable();
    table.jsonb('payload_json').notNullable();
    table.text('payload_hash').notNullable();
    table.text('status').notNullable();
    table.integer('attempt_count').notNullable().defaultTo(0);
    table.timestamp('next_attempt_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.text('last_error').nullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['event_type', 'entity_type', 'entity_id', 'payload_hash']);
    table.index(['next_attempt_at']);
  });
  await knex.raw(
    `alter table outbox_events add constraint outbox_events_type_check check (${checkIn('event_type', OUTBOX_EVENTS)})`,
  );
  await knex.raw(
    `alter table outbox_events add constraint outbox_events_status_check check (${checkIn('status', OUTBOX_STATUS)})`,
  );

  await knex.schema.createTable('audit_log', (table) => {
    table.uuid('id').primary();
    table.uuid('actor_user_id').nullable().references('id').inTable('users');
    table.text('actor_type').notNullable();
    table.text('event_type').notNullable();
    table.text('entity_type').notNullable();
    table.uuid('entity_id').notNullable();
    table.jsonb('payload_json').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['created_at']);
  });
  await knex.raw(`alter table audit_log add constraint audit_actor_type_check check (${checkIn('actor_type', ['user', 'system'])})`);
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('audit_log');
  await knex.schema.dropTableIfExists('outbox_events');
  await knex.schema.dropTableIfExists('notification_recipients');
  await knex.schema.dropTableIfExists('notification_settings');
  await knex.schema.dropTableIfExists('ticket_attachments');
  await knex.schema.dropTableIfExists('ticket_comment_mentions');
  await knex.schema.dropTableIfExists('ticket_comments');
  await knex.schema.dropTableIfExists('ticket_status_history');
  await knex.schema.dropTableIfExists('ticket_assignees');
  await knex.schema.dropTableIfExists('tickets');
  await knex.schema.dropTableIfExists('projects');
  await knex.schema.dropTableIfExists('sessions');
  await knex.schema.dropTableIfExists('users');
}
