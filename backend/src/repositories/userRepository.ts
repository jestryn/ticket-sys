import { db } from '../db/knex.js';
import type { Role } from '../domain.js';

export type UserRow = {
  id: string;
  email: string;
  name: string;
  role: Role;
  password_hash: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

export const userRepository = {
  async findByEmail(email: string): Promise<UserRow | undefined> {
    return db<UserRow>('users').whereRaw('lower(email) = lower(?)', [email]).first();
  },

  async findById(id: string): Promise<UserRow | undefined> {
    return db<UserRow>('users').where({ id }).first();
  },

  async list(): Promise<Array<Omit<UserRow, 'password_hash'>>> {
    return db('users')
      .select('id', 'email', 'name', 'role', 'is_active', 'created_at', 'updated_at')
      .orderBy('created_at', 'desc');
  },

  async create(input: {
    id: string;
    email: string;
    name: string;
    role: Role;
    password_hash: string;
  }): Promise<void> {
    const now = new Date();
    await db('users').insert({ ...input, is_active: true, created_at: now, updated_at: now });
  },

  async update(id: string, updates: Partial<Pick<UserRow, 'name' | 'role' | 'is_active'>>): Promise<void> {
    await db('users').where({ id }).update({ ...updates, updated_at: new Date() });
  },

  async resetPassword(id: string, passwordHash: string): Promise<void> {
    await db('users').where({ id }).update({ password_hash: passwordHash, updated_at: new Date() });
  },

  async deactivate(id: string): Promise<void> {
    await db('users').where({ id }).update({ is_active: false, updated_at: new Date() });
  },

  async findManyByIds(ids: string[]): Promise<Array<{ id: string; email: string; name: string }>> {
    if (ids.length === 0) {
      return [];
    }

    return db('users').select('id', 'email', 'name').whereIn('id', ids).andWhere('is_active', true);
  },

  async findByEmails(emails: string[]): Promise<Array<{ id: string; email: string }>> {
    if (emails.length === 0) {
      return [];
    }

    return db('users')
      .select('id', 'email')
      .whereIn(
        db.raw('lower(email)'),
        emails.map((email) => email.toLowerCase()),
      );
  },
};
