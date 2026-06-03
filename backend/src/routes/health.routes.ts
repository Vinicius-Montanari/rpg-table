import type { FastifyInstance } from 'fastify';
import { healthCheck } from '../controllers/health.controller.js';

/**
 * Registra a rota GET /health.
 */
export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', healthCheck);
}
