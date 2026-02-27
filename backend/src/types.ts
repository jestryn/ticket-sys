import type { Role } from './domain.js';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  is_active: boolean;
};

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
    sessionId?: string;
    sessionToken?: string;
  }
}
