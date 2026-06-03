import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middlewares/authenticate.js';
import {
  create,
  get,
  listMine,
  listTemplates,
  remove,
  saveTemplate,
  update,
} from '../controllers/sheets.controller.js';

/** Rotas de fichas (todas protegidas por JWT), sob /api/sheets. */
export async function sheetRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.post('/', create);
  app.get('/', listMine);
  app.get('/:id', get);
  app.put('/:id', update);
  app.delete('/:id', remove);
}

/** Rotas de templates de ficha, sob /api/sheet-templates. */
export async function sheetTemplateRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/', listTemplates);
  app.post('/', saveTemplate);
}
