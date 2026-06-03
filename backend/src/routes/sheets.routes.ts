import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middlewares/authenticate.js';
import { create, get, update } from '../controllers/sheets.controller.js';

/** Rotas de fichas (todas protegidas por JWT), sob /api/sheets. */
export async function sheetRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.post('/', create);
  app.get('/:id', get);
  app.put('/:id', update);
}
