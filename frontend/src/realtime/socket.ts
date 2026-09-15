import { io, type Socket } from 'socket.io-client';
import { API_BASE } from '../config';
import { useBoardStore } from '../store/useBoardStore';
import { usePresenceStore, type OnlineUser } from '../store/usePresenceStore';
import { useChatStore, nextId, type ChatEntry } from '../store/useChatStore';
import { useAuthStore } from '../store/useAuthStore';
import { useMesaStore } from '../store/useMesaStore';
import { useHotbarStore } from '../hotbar/useHotbarStore';
import { useSheetCache } from '../store/useSheetCache';
import type { BoardState, CombatView, FogReveal, GridConfig, Token } from '../types';

let socket: Socket | null = null;
let currentCampaignId: string | null = null;

/** Conecta ao backend com o JWT e entra na campanha; sincroniza o board store. */
export function connectToCampaign(token: string, campaignId: string): Socket {
  disconnect();
  currentCampaignId = campaignId;

  socket = io(API_BASE, { auth: { token }, transports: ['websocket'], reconnection: true });
  const board = useBoardStore.getState();

  socket.on('connect', () => {
    socket?.emit('join_campaign', { campaignId });
  });

  socket.on('board_state', (payload: { campaignId: string; board: BoardState }) => {
    board.setBoard(payload.board);
  });

  socket.on('token_moved', (p: { tokenId: string; x: number; y: number }) => {
    useBoardStore.getState().upsertTokenPosition(p.tokenId, p.x, p.y);
  });

  socket.on('token_added', (p: { token: Token }) => {
    useBoardStore.getState().addToken(p.token);
  });

  socket.on('token_removed', (p: { tokenId: string }) => {
    useBoardStore.getState().removeToken(p.tokenId);
  });

  socket.on('fog_updated', (p: { revealed: FogReveal[] }) => {
    useBoardStore.getState().setFog(p.revealed ?? []);
  });

  socket.on('board_updated', (p: { mapUrl?: string | null; grid?: GridConfig }) => {
    if (p.mapUrl !== undefined) useBoardStore.getState().setMapUrl(p.mapUrl);
    if (p.grid) useBoardStore.getState().setGrid(p.grid);
  });

  socket.on('sheet_stat_updated', (p: { sheetId: string; hp: { current: number; max: number } | null; hpPercent: number | null }) => {
    useBoardStore.getState().setHp(p.sheetId, { hp: p.hp, hpPercent: p.hpPercent });
  });

  // --- Combate, ocultação e configurações da mesa ---
  socket.on('combat_updated', (p: { combat: CombatView }) => useBoardStore.getState().setCombat(p.combat));
  socket.on('token_updated', (p: { token: Token }) => useBoardStore.getState().updateToken(p.token));
  socket.on('campaign_settings_updated', () => useBoardStore.getState().bumpParty());

  // --- Presença ---
  socket.on('presence', (p: { online: OnlineUser[] }) => {
    usePresenceStore.getState().setOnline(p.online ?? []);
  });

  // --- Chat / rolagens / sussurros ---
  const chat = useChatStore.getState();
  socket.on('chat_history', (p: { messages: any[] }) => {
    chat.setHistory(
      (p.messages ?? []).map((m) => ({
        id: nextId(),
        kind: m.type,
        userId: m.userId,
        username: m.username,
        content: m.content,
        formula: m.roll?.formula,
        total: m.roll?.total,
        rolls: m.roll?.rolls,
        label: m.label,
        secret: m.secret,
      })),
    );
  });
  const arrive = (entry: ChatEntry) => {
    useChatStore.getState().add(entry);
    useMesaStore.getState().receiveChat(entry, useAuthStore.getState().user?.id);
  };
  socket.on('chat_message', (m: any) => arrive({ id: nextId(), kind: 'chat', userId: m.userId, username: m.username, content: m.content }));
  socket.on('dice_result', (m: any) =>
    arrive({
      id: nextId(),
      kind: 'dice',
      userId: m.userId,
      username: m.username,
      content: m.content,
      formula: m.roll?.formula,
      total: m.roll?.total,
      rolls: m.roll?.rolls,
      label: m.label,
      secret: m.secret,
    }),
  );
  socket.on('whisper_message', (m: any) =>
    arrive({ id: nextId(), kind: 'whisper', userId: m.userId, username: m.username, content: m.content, to: m.to }),
  );

  // --- Apontar no mapa ---
  socket.on('map_ping', (p: { x: number; y: number }) => useMesaStore.getState().addPing(p.x, p.y, false));

  return socket;
}

export function disconnect() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  useBoardStore.getState().reset();
  usePresenceStore.getState().reset();
  useChatStore.getState().reset();
  useMesaStore.getState().reset();
  useHotbarStore.getState().reset();
  useSheetCache.getState().reset();
}

// --- Emissores ---
export function emitMoveToken(campaignId: string, tokenId: string, x: number, y: number) {
  socket?.emit('move_token', { campaignId, tokenId, x, y });
}
export function emitAddToken(campaignId: string, token: Omit<Token, 'id'> & { id?: string }) {
  socket?.emit('add_token', { campaignId, token });
}
export function emitRemoveToken(campaignId: string, tokenId: string) {
  socket?.emit('remove_token', { campaignId, tokenId });
}
export function emitUpdateFog(campaignId: string, revealed: FogReveal[]) {
  socket?.emit('update_fog', { campaignId, revealed });
}
export function emitSetMap(campaignId: string, mapUrl: string) {
  socket?.emit('set_map', { campaignId, mapUrl });
}
export function emitUpdateGrid(campaignId: string, grid: Partial<GridConfig>) {
  socket?.emit('update_grid', { campaignId, grid });
}
export function emitSendMessage(campaignId: string, content: string, label?: string) {
  socket?.emit('send_message', { campaignId, content, ...(label ? { label } : {}) });
}
export function emitUpdateSheetStat(campaignId: string, sheetId: string, current: number, max?: number) {
  socket?.emit('update_sheet_stat', { campaignId, sheetId, current, max });
}
export function emitMapPing(campaignId: string, x: number, y: number) {
  socket?.emit('map_ping', { campaignId, x, y });
}

export type Ack = { ok: boolean; error?: string };

function emitAck(event: string, payload: object): Promise<Ack> {
  if (!socket) return Promise.resolve({ ok: false, error: 'Sem conexão com a mesa.' });
  return (socket.timeout(5000).emitWithAck(event, payload) as Promise<Ack>).catch(() => ({ ok: false, error: 'A mesa não respondeu. Tente de novo.' }));
}

export const emitSetTokenHidden = (campaignId: string, tokenId: string, hidden: boolean) => emitAck('set_token_hidden', { campaignId, tokenId, hidden });
export const emitCombatStart = (campaignId: string, tokenIds: string[]) => emitAck('combat_start', { campaignId, tokenIds });
export const emitCombatNext = (campaignId: string) => emitAck('combat_next', { campaignId });
export const emitCombatEnd = (campaignId: string) => emitAck('combat_end', { campaignId });
export const emitCombatSetScore = (campaignId: string, tokenId: string, score: number) => emitAck('combat_set_score', { campaignId, tokenId, score });

// Auxílio de desenvolvimento/validação: expõe ações e estado no window (somente DEV).
if (import.meta.env.DEV) {
  (window as unknown as { __vtt: unknown }).__vtt = {
    get campaignId() {
      return currentCampaignId;
    },
    get connected() {
      return socket?.connected ?? false;
    },
    board: () => useBoardStore.getState(),
    emitMoveToken,
    emitAddToken,
    emitRemoveToken,
    emitUpdateFog,
    emitSetMap,
    emitUpdateGrid,
    emitSendMessage,
    emitUpdateSheetStat,
  };
}
