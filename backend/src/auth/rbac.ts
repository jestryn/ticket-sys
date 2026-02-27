import type { AuthUser } from '../types.js';
import type { Role } from '../domain.js';
import { throwForbidden, throwUnauthorized } from '../utils/errors.js';

const roleWeight: Record<Role, number> = {
  requester: 1,
  dev: 2,
  admin: 3,
};

export function requireAuth(user: AuthUser | undefined): asserts user is AuthUser {
  if (!user) {
    throwUnauthorized();
  }
}

export function requireRole(user: AuthUser | undefined, minRole: Role): asserts user is AuthUser {
  requireAuth(user);
  if (roleWeight[user.role] < roleWeight[minRole]) {
    throwForbidden();
  }
}

export function canAccessTicket(user: AuthUser, requesterUserId: string): boolean {
  if (user.role === 'requester') {
    return user.id === requesterUserId;
  }
  return true;
}

export function assertTicketAccess(user: AuthUser, requesterUserId: string): void {
  if (!canAccessTicket(user, requesterUserId)) {
    throwForbidden('You are not allowed to access this ticket');
  }
}

export function canUseInternalNotes(user: AuthUser): boolean {
  return user.role === 'dev' || user.role === 'admin';
}
