import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middlewares/authenticate.js';
import { create, join, list, remove, updateSettings } from '../controllers/campaigns.controller.js';
import { uploadImage, uploadMap } from '../controllers/upload.controller.js';
import { listForCampaign, listParty } from '../controllers/sheets.controller.js';
import { getHotbar, getNotes, putHotbar, putNotes } from '../controllers/gm.controller.js';
import {
  create as createMonster,
  list as listMonsters,
  remove as removeMonster,
  update as updateMonster,
} from '../controllers/monsters.controller.js';

/**
 * Rotas de campanhas, registradas sob /api/campaigns. Todas protegidas.
 */
export async function campaignRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.post('/', create);
  app.get('/', list);
  app.post('/join', join);
  app.delete('/:id', remove);
  app.patch('/:id/settings', updateSettings);
  app.post('/:id/map', uploadMap);
  app.post('/:id/image', uploadImage);
  app.get('/:id/sheets', listForCampaign);
  app.get('/:id/party', listParty);

  // Bestiário (monstros/boss)
  app.get('/:id/monsters', listMonsters);
  app.post('/:id/monsters', createMonster);
  app.put('/:id/monsters/:mid', updateMonster);
  app.delete('/:id/monsters/:mid', removeMonster);

  // Mestre: notas da sessão e páginas próprias da barra de ações
  app.get('/:id/notes', getNotes);
  app.put('/:id/notes', putNotes);
  app.get('/:id/gm-hotbar', getHotbar);
  app.put('/:id/gm-hotbar', putHotbar);
}
