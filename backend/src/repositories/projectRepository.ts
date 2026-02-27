import { db } from '../db/knex.js';

export type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

export const projectRepository = {
  async list(): Promise<ProjectRow[]> {
    return db<ProjectRow>('projects').select('*').orderBy('name', 'asc');
  },

  async findById(id: string): Promise<ProjectRow | undefined> {
    return db<ProjectRow>('projects').where({ id }).first();
  },

  async create(input: { id: string; name: string; description?: string | null; is_active?: boolean }): Promise<void> {
    const now = new Date();
    await db('projects').insert({
      id: input.id,
      name: input.name,
      description: input.description ?? null,
      is_active: input.is_active ?? true,
      created_at: now,
      updated_at: now,
    });
  },

  async update(
    id: string,
    input: { name?: string; description?: string | null; is_active?: boolean },
  ): Promise<void> {
    await db('projects').where({ id }).update({ ...input, updated_at: new Date() });
  },
};
