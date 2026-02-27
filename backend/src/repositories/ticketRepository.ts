import type { Knex } from 'knex';
import { subDays } from 'date-fns';
import { db } from '../db/knex.js';
import type { AuthUser } from '../types.js';
import type { TicketStatus } from '../domain.js';

export type TicketRow = {
  id: string;
  project_id: string;
  type: string;
  priority: string;
  title: string;
  description: string;
  business_impact_level: string;
  business_impact_detail: string;
  steps_to_reproduce: string | null;
  expected_behavior: string | null;
  actual_behavior: string | null;
  environment: string | null;
  status: TicketStatus;
  requester_user_id: string;
  created_at: Date;
  updated_at: Date;
};

export type TicketFilters = {
  status?: string;
  project_id?: string;
  type?: string;
  priority?: string;
  search?: string;
  page: number;
  pageSize: number;
  sortField?: string;
  sortDirection?: 'asc' | 'desc';
  assignment?: 'all' | 'unassigned' | 'assignedToMe';
  currentUserId: string;
};

function applyTicketFilters(
  query: Knex.QueryBuilder,
  user: AuthUser,
  filters: TicketFilters,
): Knex.QueryBuilder {
  if (user.role === 'requester') {
    query.where('tickets.requester_user_id', user.id);
  }

  if (filters.status) {
    query.where('tickets.status', filters.status);
  }
  if (filters.project_id) {
    query.where('tickets.project_id', filters.project_id);
  }
  if (filters.type) {
    query.where('tickets.type', filters.type);
  }
  if (filters.priority) {
    query.where('tickets.priority', filters.priority);
  }

  if (filters.search) {
    query.andWhere((qb) => {
      qb.whereILike('tickets.title', `%${filters.search}%`).orWhereILike(
        'tickets.description',
        `%${filters.search}%`,
      );
    });
  }

  if (user.role !== 'requester') {
    if (filters.assignment === 'unassigned') {
      query.whereNotExists(function whereAssignees() {
        this.select(db.raw('1')).from('ticket_assignees').whereRaw('ticket_assignees.ticket_id = tickets.id');
      });
    }

    if (filters.assignment === 'assignedToMe') {
      query.whereExists(function whereMe() {
        this.select(db.raw('1'))
          .from('ticket_assignees')
          .whereRaw('ticket_assignees.ticket_id = tickets.id')
          .andWhere('ticket_assignees.user_id', filters.currentUserId);
      });
    }
  }

  return query;
}

export const ticketRepository = {
  async createTicket(trx: Knex.Transaction, input: TicketRow): Promise<void> {
    await trx('tickets').insert(input);
  },

  async addStatusHistory(
    trx: Knex.Transaction,
    input: {
      id: string;
      ticket_id: string;
      from_status: string | null;
      to_status: string;
      actor_user_id: string;
      created_at: Date;
    },
  ): Promise<void> {
    await trx('ticket_status_history').insert(input);
  },

  async findById(id: string): Promise<(TicketRow & { project_name: string; requester_email: string }) | undefined> {
    return db('tickets')
      .join('projects', 'tickets.project_id', 'projects.id')
      .join('users as requester', 'tickets.requester_user_id', 'requester.id')
      .select('tickets.*', 'projects.name as project_name', 'requester.email as requester_email')
      .where('tickets.id', id)
      .first();
  },

  async list(user: AuthUser, filters: TicketFilters): Promise<{ rows: any[]; total: number }> {
    const base = db('tickets')
      .leftJoin('projects', 'tickets.project_id', 'projects.id')
      .leftJoin('users as requester', 'tickets.requester_user_id', 'requester.id')
      .select(
        'tickets.*',
        'projects.name as project_name',
        'requester.email as requester_email',
        db.raw(
          `(select count(*)::int from ticket_comments tc where tc.ticket_id = tickets.id and tc.deleted_at is null) as comment_count`,
        ),
      );

    applyTicketFilters(base, user, filters);

    const countQuery = base.clone().clearSelect().countDistinct<{ count: string }>('tickets.id as count').first();
    const total = Number((await countQuery)?.count ?? 0);

    const sortField = ['updated_at', 'created_at', 'priority', 'status'].includes(filters.sortField ?? '')
      ? `tickets.${filters.sortField}`
      : 'tickets.updated_at';
    const sortDir = filters.sortDirection ?? 'desc';

    const rows = await base
      .orderBy(sortField, sortDir)
      .limit(filters.pageSize)
      .offset((filters.page - 1) * filters.pageSize);

    return { rows, total };
  },

  async replaceAssignees(
    trx: Knex.Transaction,
    ticketId: string,
    userIds: string[],
  ): Promise<void> {
    await trx('ticket_assignees').where({ ticket_id: ticketId }).delete();
    if (userIds.length > 0) {
      const now = new Date();
      await trx('ticket_assignees').insert(
        userIds.map((userId) => ({ ticket_id: ticketId, user_id: userId, created_at: now })),
      );
    }
  },

  async listAssignees(ticketId: string): Promise<Array<{ id: string; email: string; name: string }>> {
    return db('ticket_assignees')
      .join('users', 'ticket_assignees.user_id', 'users.id')
      .select('users.id', 'users.email', 'users.name')
      .where('ticket_assignees.ticket_id', ticketId)
      .orderBy('users.email', 'asc');
  },

  async updateStatus(trx: Knex.Transaction, ticketId: string, status: TicketStatus): Promise<void> {
    await trx('tickets').where({ id: ticketId }).update({ status, updated_at: new Date() });
  },

  async history(ticketId: string): Promise<any[]> {
    return db('ticket_status_history')
      .join('users', 'ticket_status_history.actor_user_id', 'users.id')
      .select(
        'ticket_status_history.id',
        'ticket_status_history.from_status',
        'ticket_status_history.to_status',
        'ticket_status_history.created_at',
        'users.email as actor_email',
      )
      .where('ticket_status_history.ticket_id', ticketId)
      .orderBy('ticket_status_history.created_at', 'asc');
  },

  async devDashboard(userId: string): Promise<any> {
    const waiting = 'Waiting on Requester';
    const blocked = 'Blocked';

    const [{ count: unassignedCountRaw }, { count: assignedToMeCountRaw }, { count: waitingCountRaw }, { count: blockedCountRaw }] =
      await Promise.all([
        db('tickets')
          .whereNotExists(function noAssignees() {
            this.select(db.raw('1')).from('ticket_assignees').whereRaw('ticket_assignees.ticket_id = tickets.id');
          })
          .count<{ count: string }>('id as count')
          .first(),
        db('tickets')
          .whereExists(function assignedMe() {
            this.select(db.raw('1'))
              .from('ticket_assignees')
              .whereRaw('ticket_assignees.ticket_id = tickets.id')
              .andWhere('ticket_assignees.user_id', userId);
          })
          .count<{ count: string }>('id as count')
          .first(),
        db('tickets').where({ status: waiting }).count<{ count: string }>('id as count').first(),
        db('tickets').where({ status: blocked }).count<{ count: string }>('id as count').first(),
      ]);

    const recentActivity = await db('tickets')
      .leftJoin('projects', 'tickets.project_id', 'projects.id')
      .select('tickets.id', 'tickets.title', 'tickets.status', 'tickets.updated_at', 'projects.name as project_name')
      .where('tickets.updated_at', '>=', subDays(new Date(), 7))
      .orderBy('tickets.updated_at', 'desc')
      .limit(10);

    const [unassignedSamples, assignedToMeSamples, waitingSamples, blockedSamples] = await Promise.all([
      db('tickets')
        .leftJoin('projects', 'tickets.project_id', 'projects.id')
        .select('tickets.id', 'tickets.title', 'tickets.status', 'projects.name as project_name', 'tickets.updated_at')
        .whereNotExists(function noAssignees() {
          this.select(db.raw('1')).from('ticket_assignees').whereRaw('ticket_assignees.ticket_id = tickets.id');
        })
        .orderBy('tickets.updated_at', 'desc')
        .limit(5),
      db('tickets')
        .leftJoin('projects', 'tickets.project_id', 'projects.id')
        .select('tickets.id', 'tickets.title', 'tickets.status', 'projects.name as project_name', 'tickets.updated_at')
        .whereExists(function assignedMe() {
          this.select(db.raw('1'))
            .from('ticket_assignees')
            .whereRaw('ticket_assignees.ticket_id = tickets.id')
            .andWhere('ticket_assignees.user_id', userId);
        })
        .orderBy('tickets.updated_at', 'desc')
        .limit(5),
      db('tickets')
        .leftJoin('projects', 'tickets.project_id', 'projects.id')
        .select('tickets.id', 'tickets.title', 'tickets.status', 'projects.name as project_name', 'tickets.updated_at')
        .where('tickets.status', waiting)
        .orderBy('tickets.updated_at', 'desc')
        .limit(5),
      db('tickets')
        .leftJoin('projects', 'tickets.project_id', 'projects.id')
        .select('tickets.id', 'tickets.title', 'tickets.status', 'projects.name as project_name', 'tickets.updated_at')
        .where('tickets.status', blocked)
        .orderBy('tickets.updated_at', 'desc')
        .limit(5),
    ]);

    return {
      counts: {
        unassigned: Number(unassignedCountRaw ?? 0),
        assignedToMe: Number(assignedToMeCountRaw ?? 0),
        waitingOnRequester: Number(waitingCountRaw ?? 0),
        blocked: Number(blockedCountRaw ?? 0),
      },
      buckets: {
        unassigned: unassignedSamples,
        assignedToMe: assignedToMeSamples,
        waitingOnRequester: waitingSamples,
        blocked: blockedSamples,
        recentActivity,
      },
    };
  },
};
