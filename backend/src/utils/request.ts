import type { FastifyRequest } from 'fastify';
import { getAuthUserFromRequest } from '../auth/session.js';
import type { AuthUser } from '../types.js';
import { throwUnauthorized } from './errors.js';

export async function loadRequestUser(request: FastifyRequest): Promise<AuthUser | null> {
  const user = await getAuthUserFromRequest(request);
  request.user = user ?? undefined;
  return user;
}

export async function requireRequestUser(request: FastifyRequest): Promise<AuthUser> {
  const user = await loadRequestUser(request);
  if (!user) {
    throwUnauthorized();
  }
  return user;
}
