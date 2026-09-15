import type { Server, Socket } from 'socket.io';
import { findCampaignById, getMemberRole, hpVisibilityOf } from '../models/campaign.model.js';
import { getSheetById, updateHp } from '../models/sheet.model.js';
import { redactPartyMember, toPartyMember } from '../sheets/party.js';
import type { SocketData } from './socket.js';
import { emitToViewers } from './viewers.js';

/**
 * Handler de atualização rápida de status da ficha (ex.: HP).
 *
 * Estratégia de performance: o broadcast em tempo real é emitido IMEDIATAMENTE
 * e a escrita no MongoDB é disparada de forma assíncrona (fire-and-forget),
 * para não travar a fila de eventos do WebSocket (movimentação de tokens etc.).
 */
export function registerSheetHandlers(_io: Server, socket: Socket) {
  const data = socket.data as SocketData;

  socket.on('update_sheet_stat', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, sheetId, current, max } = payload ?? {};
    if (!campaignId || !data.campaigns.has(campaignId) || !sheetId) {
      return ack?.({ ok: false, error: 'Parâmetros inválidos ou fora da sala' });
    }

    // Permissão: dono da ficha ou GM da campanha.
    const sheet = await getSheetById(sheetId);
    if (!sheet || sheet.campaignId !== campaignId) {
      return ack?.({ ok: false, error: 'Ficha não encontrada nesta campanha' });
    }
    const role = await getMemberRole(campaignId, data.userId);
    const canEdit = sheet.ownerId === data.userId || role === 'GM';
    if (!canEdit) {
      socket.emit('sheet_error', { error: 'Sem permissão para alterar esta ficha' });
      return ack?.({ ok: false, error: 'Sem permissão' });
    }

    const nextMax = typeof max === 'number' ? max : sheet.derivedStats.hp.max;
    const hp = { current: Number(current), max: nextMax };

    // 1) Broadcast imediato, com o PV que cada membro pode ver (visibilidade da campanha).
    const campaign = await findCampaignById(campaignId);
    const member = toPartyMember({ ...sheet, derivedStats: { ...sheet.derivedStats, hp } });
    const visibility = hpVisibilityOf(campaign?.settings);
    await emitToViewers(_io, campaignId, 'sheet_stat_updated', (viewer) => {
      const seen = redactPartyMember(member, viewer, visibility);
      return { sheetId, hp: seen.hp, hpPercent: seen.hpPercent };
    });
    ack?.({ ok: true, hp });

    // 2) Persistência assíncrona no MongoDB (não bloqueia a fila do WS).
    void updateHp(sheetId, hp.current, nextMax).catch((err) => {
      console.error(`[sheets] falha ao persistir HP da ficha ${sheetId}:`, err);
    });
  });
}
