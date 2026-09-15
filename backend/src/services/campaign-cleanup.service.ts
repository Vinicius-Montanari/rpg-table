import { connectMongo } from '../config/mongo.js';
import { redis } from '../config/redis.js';

/**
 * Remove dados satélite de uma campanha em Mongo e Redis, evitando órfãos.
 * As coleções/keys pertencem a fases futuras (chat, grid, fichas); por isso
 * cada etapa é tolerante a falhas e a ausência de dados é um no-op.
 */
export async function cleanupCampaignData(campaignId: string): Promise<void> {
  // --- MongoDB: chat_logs e character_sheets ---
  try {
    const db = await connectMongo();
    await Promise.all([
      db.collection('chat_logs').deleteMany({ campaignId }),
      db.collection('character_sheets').deleteMany({ campaignId }),
      db.collection('campaign_monsters').deleteMany({ campaignId }),
      db.collection('campaign_notes').deleteMany({ campaignId }),
      db.collection('gm_hotbars').deleteMany({ campaignId }),
    ]);
  } catch (err) {
    console.error(`[cleanup] falha ao limpar Mongo da campanha ${campaignId}:`, err);
  }

  // --- Estado do tabuleiro (Redis campaign_board:<id> + Mongo campaign_boards) ---
  try {
    const { deleteCampaignBoard } = await import('../models/board.model.js');
    await deleteCampaignBoard(campaignId);
  } catch (err) {
    console.error(`[cleanup] falha ao limpar tabuleiro da campanha ${campaignId}:`, err);
  }

  // --- Redis: sala da campanha (chaves room:<id>:* e campaign:<id>:*) ---
  try {
    const patterns = [`room:${campaignId}:*`, `campaign:${campaignId}:*`];
    for (const pattern of patterns) {
      const keys: string[] = [];
      let cursor = '0';
      do {
        const [next, batch] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = next;
        keys.push(...batch);
      } while (cursor !== '0');
      if (keys.length) await redis.del(...keys);
    }
  } catch (err) {
    console.error(`[cleanup] falha ao limpar Redis da campanha ${campaignId}:`, err);
  }
}
