import { randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { getMemberRole } from '../models/campaign.model.js';
import {
  addToken,
  getBoard,
  moveToken,
  mutateCombat,
  removeToken,
  setMap,
  setTokenHidden,
  updateFog,
  updateGrid,
  type BoardState,
} from '../models/board.model.js';
import { getSheetById } from '../models/sheet.model.js';
import { getMonster } from '../models/monster.model.js';
import { activeTokenId, combatView, nextTurn, noCombat, setScore, startCombat } from '../combat/combat.js';
import { monsterInitiative, sheetInitiative } from '../combat/initiative.js';
import { hiddenIds } from '../board/visibility.js';
import { roomName, type SocketData } from './socket.js';
import { emitToViewers } from './viewers.js';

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

  /** Só o mestre; responde o ack e avisa quando não for. */
  async function ensureGm(campaignId: string | undefined, message: string, ack?: (res: unknown) => void) {
    const role = await ensureMember(campaignId);
    if (!role) {
      ack?.({ ok: false, error: 'Sem permissão na sala' });
      return false;
    }
    if (role !== 'GM') {
      socket.emit('board_error', { error: message });
      ack?.({ ok: false, error: message });
      return false;
    }
    return true;
  }

  /** Cada membro recebe o combate que pode ver. */
  async function broadcastCombat(campaignId: string, board: BoardState) {
    const hidden = hiddenIds(board);
    await emitToViewers(io, campaignId, 'combat_updated', (viewer) => ({ combat: combatView(board.combat ?? noCombat(), hidden, viewer.isGm) }));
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
    const moved = { tokenId, x, y, by: data.userId };
    if (result.token.hidden) await emitToViewers(io, campaignId, 'token_moved', (v) => (v.isGm ? moved : null), { exceptSocketId: socket.id });
    else socket.to(roomName(campaignId)).emit('token_moved', moved);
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
    if (created.hidden) await emitToViewers(io, campaignId, 'token_added', (v) => (v.isGm ? { token: created } : null));
    else io.to(roomName(campaignId)).emit('token_added', { token: created });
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
    if (removed) {
      const board = await getBoard(campaignId);
      if (board.combat) await broadcastCombat(campaignId, board);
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

  // --- Ocultar ou revelar token (mestre) ---
  socket.on('set_token_hidden', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, tokenId, hidden } = payload ?? {};
    if (!(await ensureGm(campaignId, 'Apenas o GM oculta tokens', ack))) return;
    const token = await setTokenHidden(campaignId, tokenId, Boolean(hidden));
    if (!token) return ack?.({ ok: false, error: 'Token não encontrado' });

    await emitToViewers(io, campaignId, 'token_updated', (v) => (v.isGm ? { token } : null));
    await emitToViewers(io, campaignId, token.hidden ? 'token_removed' : 'token_added', (v) => (v.isGm ? null : token.hidden ? { tokenId } : { token }));
    const board = await getBoard(campaignId);
    if (board.combat?.active) await broadcastCombat(campaignId, board);
    ack?.({ ok: true, token });
  });

  // --- Iniciar combate: o servidor rola a iniciativa de cada token (mestre) ---
  socket.on('combat_start', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, tokenIds } = payload ?? {};
    if (!(await ensureGm(campaignId, 'Apenas o GM inicia o combate', ack))) return;

    const board = await getBoard(campaignId);
    const wanted = Array.isArray(tokenIds) ? new Set(tokenIds.map(String)) : null;
    const tokens = board.tokens.filter((t) => !wanted || wanted.has(t.id));
    const entries = await Promise.all(
      tokens.map(async (t) => {
        const sheet = t.characterSheetId ? await getSheetById(t.characterSheetId) : null;
        const monster = !sheet && t.monsterId ? await getMonster(t.monsterId) : null;
        const modifier = sheet ? sheetInitiative(sheet) : monster ? monsterInitiative(monster) : 0;
        return { tokenId: t.id, score: randomInt(1, 21) + modifier };
      }),
    );

    const next = await mutateCombat(campaignId, () => startCombat(entries));
    await broadcastCombat(campaignId, next);
    ack?.({ ok: true });
  });

  // --- Passar o turno: mestre ou dono do token da vez ---
  socket.on('combat_next', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId } = payload ?? {};
    const role = await ensureMember(campaignId);
    if (!role) return ack?.({ ok: false, error: 'Sem permissão na sala' });

    const board = await getBoard(campaignId);
    const activeId = activeTokenId(board.combat ?? noCombat());
    const owner = board.tokens.find((t) => t.id === activeId)?.ownerId;
    if (role !== 'GM' && owner !== data.userId) {
      return ack?.({ ok: false, error: 'Só o mestre ou quem está na vez passa o turno' });
    }

    const next = await mutateCombat(campaignId, (combat) => nextTurn(combat));
    await broadcastCombat(campaignId, next);
    ack?.({ ok: true });
  });

  // --- Encerrar combate (mestre) ---
  socket.on('combat_end', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId } = payload ?? {};
    if (!(await ensureGm(campaignId, 'Apenas o GM encerra o combate', ack))) return;
    const next = await mutateCombat(campaignId, () => noCombat());
    await broadcastCombat(campaignId, next);
    ack?.({ ok: true });
  });

  // --- Mudar a iniciativa de um token (mestre) ---
  socket.on('combat_set_score', async (payload, ack?: (res: unknown) => void) => {
    const { campaignId, tokenId, score } = payload ?? {};
    if (!(await ensureGm(campaignId, 'Apenas o GM muda a iniciativa', ack))) return;
    if (typeof score !== 'number' || !Number.isFinite(score)) return ack?.({ ok: false, error: 'Iniciativa inválida' });
    const next = await mutateCombat(campaignId, (combat) => setScore(combat, String(tokenId), Math.round(score)));
    await broadcastCombat(campaignId, next);
    ack?.({ ok: true });
  });
}
