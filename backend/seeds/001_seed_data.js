import bcrypt from 'bcryptjs';

const ids = {
  users: {
    admin: '11111111-1111-1111-1111-111111111111',
    dev: '22222222-2222-2222-2222-222222222222',
    requester: '33333333-3333-3333-3333-333333333333',
  },
  projects: {
    platform: '44444444-4444-4444-4444-444444444444',
    mobile: '55555555-5555-5555-5555-555555555555',
    security: '66666666-6666-6666-6666-666666666666',
  },
  tickets: {
    t1: '77777777-7777-7777-7777-777777777771',
    t2: '77777777-7777-7777-7777-777777777772',
    t3: '77777777-7777-7777-7777-777777777773',
  },
  comments: {
    c1: '88888888-8888-8888-8888-888888888881',
    c2: '88888888-8888-8888-8888-888888888882',
    c3: '88888888-8888-8888-8888-888888888883',
  },
  notificationSettings: '99999999-9999-9999-9999-999999999999',
};

export async function seed(knex) {
  await knex('audit_log').del();
  await knex('outbox_events').del();
  await knex('ticket_attachments').del();
  await knex('ticket_comment_mentions').del();
  await knex('ticket_comments').del();
  await knex('ticket_status_history').del();
  await knex('ticket_assignees').del();
  await knex('tickets').del();
  await knex('notification_recipients').del();
  await knex('notification_settings').del();
  await knex('sessions').del();
  await knex('projects').del();
  await knex('users').del();

  const [adminHash, devHash, requesterHash] = await Promise.all([
    bcrypt.hash('Admin123!', 12),
    bcrypt.hash('Dev123!', 12),
    bcrypt.hash('Req123!', 12),
  ]);

  const now = new Date();

  await knex('users').insert([
    {
      id: ids.users.admin,
      email: 'admin@example.local',
      name: 'Admin User',
      role: 'admin',
      password_hash: adminHash,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.users.dev,
      email: 'dev@example.local',
      name: 'Dev User',
      role: 'dev',
      password_hash: devHash,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.users.requester,
      email: 'req@example.local',
      name: 'Requester User',
      role: 'requester',
      password_hash: requesterHash,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ]);

  await knex('projects').insert([
    {
      id: ids.projects.platform,
      name: 'Platform Reliability',
      description: 'Core platform stability and performance requests.',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.projects.mobile,
      name: 'Mobile Experience',
      description: 'Mobile app and responsive portal enhancements.',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.projects.security,
      name: 'Security Operations',
      description: 'Access and security incident support tickets.',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ]);

  await knex('tickets').insert([
    {
      id: ids.tickets.t1,
      project_id: ids.projects.platform,
      type: 'Incident',
      priority: 'P1',
      title: 'Checkout API timeout spike',
      description: 'Checkout endpoint is timing out for ~30% requests in US-East.',
      business_impact_level: 'High',
      business_impact_detail: 'Revenue risk due to failed purchases.',
      steps_to_reproduce: 'Call /checkout with large carts during peak hours.',
      expected_behavior: 'Checkout responds within 500ms.',
      actual_behavior: 'Response times exceed 5s and often timeout.',
      environment: 'Production us-east-1',
      status: 'In Progress',
      requester_user_id: ids.users.requester,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.tickets.t2,
      project_id: ids.projects.mobile,
      type: 'Feature Request',
      priority: 'P3',
      title: 'Dark mode toggle for portal',
      description: 'Add a user-facing dark mode preference toggle.',
      business_impact_level: 'Medium',
      business_impact_detail: 'Improves usability for night-shift staff.',
      steps_to_reproduce: null,
      expected_behavior: null,
      actual_behavior: null,
      environment: 'Portal web',
      status: 'Triaged',
      requester_user_id: ids.users.requester,
      created_at: now,
      updated_at: now,
    },
    {
      id: ids.tickets.t3,
      project_id: ids.projects.security,
      type: 'Access Request',
      priority: 'P2',
      title: 'Grant read access to finance dashboard',
      description: 'Need read-only access for quarterly close process.',
      business_impact_level: 'Medium',
      business_impact_detail: 'Delays in reporting if access is blocked.',
      steps_to_reproduce: null,
      expected_behavior: 'User can open finance dashboards read-only.',
      actual_behavior: 'Access denied.',
      environment: 'Internal analytics cluster',
      status: 'Waiting on Requester',
      requester_user_id: ids.users.requester,
      created_at: now,
      updated_at: now,
    },
  ]);

  await knex('ticket_assignees').insert([
    {
      ticket_id: ids.tickets.t1,
      user_id: ids.users.dev,
      created_at: now,
    },
    {
      ticket_id: ids.tickets.t3,
      user_id: ids.users.dev,
      created_at: now,
    },
  ]);

  await knex('ticket_status_history').insert([
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      ticket_id: ids.tickets.t1,
      from_status: null,
      to_status: 'Submitted',
      actor_user_id: ids.users.requester,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
      ticket_id: ids.tickets.t1,
      from_status: 'Submitted',
      to_status: 'Triaged',
      actor_user_id: ids.users.dev,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
      ticket_id: ids.tickets.t1,
      from_status: 'Triaged',
      to_status: 'In Progress',
      actor_user_id: ids.users.dev,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4',
      ticket_id: ids.tickets.t2,
      from_status: null,
      to_status: 'Submitted',
      actor_user_id: ids.users.requester,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5',
      ticket_id: ids.tickets.t2,
      from_status: 'Submitted',
      to_status: 'Triaged',
      actor_user_id: ids.users.dev,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa6',
      ticket_id: ids.tickets.t3,
      from_status: null,
      to_status: 'Submitted',
      actor_user_id: ids.users.requester,
      created_at: now,
    },
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa7',
      ticket_id: ids.tickets.t3,
      from_status: 'Submitted',
      to_status: 'Waiting on Requester',
      actor_user_id: ids.users.dev,
      created_at: now,
    },
  ]);

  await knex('ticket_comments').insert([
    {
      id: ids.comments.c1,
      ticket_id: ids.tickets.t1,
      author_user_id: ids.users.requester,
      visibility: 'public',
      body: 'Seeing major failures since 8:00 AM ET. @dev@example.local can you check?',
      created_at: now,
      deleted_at: null,
      deleted_by_user_id: null,
    },
    {
      id: ids.comments.c2,
      ticket_id: ids.tickets.t1,
      author_user_id: ids.users.dev,
      visibility: 'internal',
      body: 'Investigating DB pool starvation in checkout service.',
      created_at: now,
      deleted_at: null,
      deleted_by_user_id: null,
    },
    {
      id: ids.comments.c3,
      ticket_id: ids.tickets.t3,
      author_user_id: ids.users.dev,
      visibility: 'public',
      body: 'Please confirm manager approval for this access request.',
      created_at: now,
      deleted_at: null,
      deleted_by_user_id: null,
    },
  ]);

  await knex('ticket_comment_mentions').insert([
    {
      id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
      comment_id: ids.comments.c1,
      mentioned_user_id: ids.users.dev,
    },
  ]);

  await knex('notification_settings').insert({
    id: ids.notificationSettings,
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
  });
}
