import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import crypto from 'node:crypto';
import { addHours, isBefore } from 'date-fns';
import { env } from '../config.js';
import { db } from '../db/knex.js';
import { randomToken } from '../utils/crypto.js';
import { throwUnauthorized } from '../utils/errors.js';
import type { AuthUser } from '../types.js';

const SESSION_COOKIE_NAME = 'tp_session';

export type SessionRecord = {
  id: string;
  user_id: string;
  session_token: string;
  created_at: Date;
  expires_at: Date;
  last_seen_at: Date;
};

export async function registerCorePlugins(app: FastifyInstance): Promise<void> {
  await app.register(cors, {
    origin: env.FRONTEND_BASE_URL,
    credentials: true,
  });

  await app.register(cookie, {
    secret: env.SESSION_SECRET,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(rateLimit, {
    global: false,
  });
}

export async function createSession(userId: string): Promise<SessionRecord> {
  const now = new Date();
  const expiresAt = addHours(now, env.SESSION_TTL_HOURS);
  const session: SessionRecord = {
    id: crypto.randomUUID(),
    user_id: userId,
    session_token: randomToken(48),
    created_at: now,
    expires_at: expiresAt,
    last_seen_at: now,
  };

  await db('sessions').insert(session);
  return session;
}

export function setSessionCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
  });
}

export async function getAuthUserFromRequest(request: FastifyRequest): Promise<AuthUser | null> {
  const sessionToken = request.cookies[SESSION_COOKIE_NAME];
  if (!sessionToken) {
    return null;
  }

  const record = await db('sessions')
    .join('users', 'sessions.user_id', 'users.id')
    .select(
      'sessions.id as session_id',
      'sessions.expires_at',
      'users.id',
      'users.email',
      'users.name',
      'users.role',
      'users.is_active',
    )
    .where('sessions.session_token', sessionToken)
    .first();

  if (!record || !record.is_active) {
    return null;
  }

  const expiresAt = new Date(record.expires_at);
  if (isBefore(expiresAt, new Date())) {
    await db('sessions').where({ id: record.session_id }).delete();
    return null;
  }

  request.sessionId = record.session_id;
  request.sessionToken = sessionToken;

  await db('sessions').where({ id: record.session_id }).update({
    last_seen_at: new Date(),
  });

  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    is_active: record.is_active,
  };
}

export async function requireRequestUser(request: FastifyRequest): Promise<AuthUser> {
  const user = await getAuthUserFromRequest(request);
  if (!user) {
    throwUnauthorized();
  }
  request.user = user;
  return user;
}

export async function deleteSessionByToken(token: string): Promise<void> {
  await db('sessions').where({ session_token: token }).delete();
}
