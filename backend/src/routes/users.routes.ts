import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middlewares/authenticate.js';
import { me } from '../controllers/users.controller.js';

/**
 * Rotas de usuário, registradas sob o prefixo /api/users.
 */
export async function userRoutes(app: FastifyInstance) {
  app.get('/me', { preHandler: authenticate }, me);
}
