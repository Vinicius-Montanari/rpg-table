import type { Server, Socket } from 'socket.io';
import { getMemberRole } from '../models/campaign.model.js';
import {
  addToken,
  moveToken,
  removeToken,
  setMap,
  updateFog,
  updateGrid,
} from '../models/board.model.js';
import { roomName, type SocketData } from './socket.js';

/**
 * Registra os handlers do tabuleiro: movimentação de tokens (com permissão),
 * inserção/remoção de tokens (GM), névoa de guerra e configurações de mapa/grid.
 */
export function registerBoardHandlers(io: Server, socket: Socket) {
  const data = socket.data as SocketData;

  /** Valida membership e retorna o papel; emite erro e retorna null se inválido. */
  async function ensureMember(campaignId: string | undefined, errorEvent = 'board_error') {
    if (!campaignId || !data.campaigns.has(campaignId)) {
      socket.emit(errorEvent, { error: 'Você não está nesta sala' });
      return null;
    }
    const role = await getMemberRole(campaignId, data.userId);
    if (!role) {
      socket.emit(errorEvent, { error: 'Você não participa desta campanha' });
      return null;
    }
    return role;
  }

  // --- Mover token (jogador só move o próprio; GM move qualquer um) ---
  socket.on('move_token', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, tokenId, x, y } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) {
      ack?.({ ok: false, error: 'Sem permissão na sala' });
      return;
    }

    const result = await moveToken(campaignId, tokenId, x, y, data.userId, role === 'GM');
    if (!result.ok) {
      const error =
        result.reason === 'not_found' ? 'Token não encontrado' : 'Você não pode mover este token';
      // Jogador tentando mover token que não é dele: ignora e avisa.
      socket.emit('board_error', { error });
      ack?.({ ok: false, error });
      return;
    }

    // Broadcast para os demais da sala.
    socket.to(roomName(campaignId)).emit('token_moved', { tokenId, x, y, by: data.userId });
    ack?.({ ok: true });
  });

  // --- Adicionar token (somente GM) ---
  socket.on('add_token', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, token } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });
    if (role !== 'GM') {
      socket.emit('board_error', { error: 'Apenas o GM pode adicionar tokens' });
      return ack?.({ ok: false, error: 'Apenas o GM pode adicionar tokens' });
    }

    const created = await addToken(campaignId, token);
    io.to(roomName(campaignId)).emit('token_added', { token: created });
    ack?.({ ok: true, token: created });
  });

  // --- Remover token (somente GM) ---
  socket.on('remove_token', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, tokenId } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });
    if (role !== 'GM') {
      socket.emit('board_error', { error: 'Apenas o GM pode remover tokens' });
      return ack?.({ ok: false, error: 'Apenas o GM pode remover tokens' });
    }

    const removed = await removeToken(campaignId, tokenId);
    if (removed) {
      io.to(roomName(campaignId)).emit('token_removed', { tokenId });
    }
    ack?.({ ok: removed });
  });

  // --- Névoa de guerra (somente GM) ---
  socket.on('update_fog', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, revealed } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });
    if (role !== 'GM') {
      socket.emit('board_error', { error: 'Apenas o GM controla a névoa' });
      return ack?.({ ok: false, error: 'Apenas o GM controla a névoa' });
    }

    await updateFog(campaignId, Array.isArray(revealed) ? revealed : []);
    socket.to(roomName(campaignId)).emit('fog_updated', { revealed });
    ack?.({ ok: true });
  });

  // --- Definir mapa de fundo (somente GM) ---
  socket.on('set_map', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, mapUrl } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });
    if (role !== 'GM') {
      socket.emit('board_error', { error: 'Apenas o GM define o mapa' });
      return ack?.({ ok: false, error: 'Apenas o GM define o mapa' });
    }

    const board = await setMap(campaignId, String(mapUrl ?? ''));
    io.to(roomName(campaignId)).emit('board_updated', { mapUrl: board.mapUrl });
    ack?.({ ok: true });
  });

  // --- Configurar grid: ligar/desligar, tamanho, cor (somente GM) ---
  socket.on('update_grid', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, grid } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });
    if (role !== 'GM') {
      socket.emit('board_error', { error: 'Apenas o GM configura o grid' });
      return ack?.({ ok: false, error: 'Apenas o GM configura o grid' });
    }

    const board = await updateGrid(campaignId, grid ?? {});
    io.to(roomName(campaignId)).emit('board_updated', { grid: board.grid });
    ack?.({ ok: true, grid: board.grid });
  });

  // --- Apontar no mapa (qualquer membro): anéis por um instante para os outros ---
  socket.on('map_ping', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, x, y } = payload ?? {};
    const valid = Number.isFinite(x) && Number.isFinite(y) && typeof x === 'number' && typeof y === 'number';
    const role = valid ? await ensureMember(campaignId) : null;
    if (!role) return ack?.({ ok: false });
    socket.to(roomName(campaignId)).emit('map_ping', { x, y, userId: data.userId });
    ack?.({ ok: true });
  });
}
