import type { FastifyInstance } from 'fastify';
import { login, refresh, register } from '../controllers/auth.controller.js';

/**
 * Rotas de autenticação, registradas sob o prefixo /api/auth.
 */
export async function authRoutes(app: FastifyInstance) {
  app.post('/register', register);
  app.post('/login', login);
  app.post('/refresh', refresh);
}
