import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/userRepository.js';
import {
  createSession,
  deleteSessionByToken,
  setSessionCookie,
  clearSessionCookie,
  getAuthUserFromRequest,
} from '../auth/session.js';
import { throwUnauthorized } from '../utils/errors.js';
import type { FastifyReply, FastifyRequest } from 'fastify';

export const authService = {
  async login(request: FastifyRequest, reply: FastifyReply, email: string, password: string) {
    const user = await userRepository.findByEmail(email);
    if (!user || !user.is_active) {
      throwUnauthorized('Invalid credentials');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throwUnauthorized('Invalid credentials');
    }

    const session = await createSession(user.id);
    setSessionCookie(reply, session.session_token);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      is_active: user.is_active,
    };
  },

  async me(request: FastifyRequest) {
    const user = await getAuthUserFromRequest(request);
    if (!user) {
      throwUnauthorized();
    }

    return user;
  },

  async logout(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = request.cookies.tp_session;
    if (token) {
      await deleteSessionByToken(token);
    }

    clearSessionCookie(reply);
  },
};
