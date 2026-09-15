import { create } from 'zustand';
import type { BoardState, CombatView, FogReveal, GridConfig, LiveHp, Token } from '../types';

interface BoardStore extends Omit<BoardState, 'combat'> {
  /** PV ao vivo por ficha, com a visibilidade da campanha já aplicada pelo servidor. */
  hpBars: Record<string, LiveHp>;
  combat: CombatView | null;
  /** Muda quando o painel do grupo precisa recarregar (ex.: o mestre mudou a visibilidade de PV). */
  partyVersion: number;
  setBoard: (board: BoardState) => void;
  upsertTokenPosition: (tokenId: string, x: number, y: number) => void;
  addToken: (token: Token) => void;
  updateToken: (token: Token) => void;
  removeToken: (tokenId: string) => void;
  setGrid: (grid: GridConfig) => void;
  setMapUrl: (mapUrl: string | null) => void;
  setFog: (revealed: FogReveal[]) => void;
  setHp: (sheetId: string, live: LiveHp) => void;
  setCombat: (combat: CombatView | null) => void;
  bumpParty: () => void;
  reset: () => void;
}

const empty = {
  mapUrl: null,
  grid: { enabled: true, size: 50, color: '#cccccc' },
  fogOfWarRevealed: [] as FogReveal[],
  tokens: [] as Token[],
  combat: null,
};

export const useBoardStore = create<BoardStore>((set) => ({
  ...empty,
  hpBars: {},
  partyVersion: 0,
  setBoard: (board) => set({ mapUrl: board.mapUrl, grid: board.grid, fogOfWarRevealed: board.fogOfWarRevealed, tokens: board.tokens, combat: board.combat ?? null }),
  setHp: (sheetId, live) => set((s) => ({ hpBars: { ...s.hpBars, [sheetId]: live } })),
  upsertTokenPosition: (tokenId, x, y) => set((s) => ({ tokens: s.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) })),
  addToken: (token) => set((s) => ({ tokens: s.tokens.some((t) => t.id === token.id) ? s.tokens : [...s.tokens, token] })),
  updateToken: (token) => set((s) => ({ tokens: s.tokens.some((t) => t.id === token.id) ? s.tokens.map((t) => (t.id === token.id ? token : t)) : [...s.tokens, token] })),
  removeToken: (tokenId) => set((s) => ({ tokens: s.tokens.filter((t) => t.id !== tokenId) })),
  setGrid: (grid) => set({ grid }),
  setMapUrl: (mapUrl) => set({ mapUrl }),
  setFog: (revealed) => set({ fogOfWarRevealed: revealed }),
  setCombat: (combat) => set({ combat }),
  bumpParty: () => set((s) => ({ partyVersion: s.partyVersion + 1 })),
  reset: () => set({ ...empty, tokens: [], fogOfWarRevealed: [], hpBars: {}, partyVersion: 0 }),
}));
