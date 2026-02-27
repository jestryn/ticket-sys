import { requireRole } from '../auth/rbac.js';
import { ticketRepository } from '../repositories/ticketRepository.js';
import type { AuthUser } from '../types.js';

export const devService = {
  async dashboard(actor: AuthUser) {
    requireRole(actor, 'dev');
    return ticketRepository.devDashboard(actor.id);
  },
};
