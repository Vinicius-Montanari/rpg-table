import { create } from 'zustand';
import type { BoardState, FogReveal, GridConfig, HpStat, Token } from '../types';

interface BoardStore extends BoardState {
  /** HP por ficha vinculada (sheetId -> {current,max}), para a barra no token. */
  hpBars: Record<string, HpStat>;
  setBoard: (board: BoardState) => void;
  upsertTokenPosition: (tokenId: string, x: number, y: number) => void;
  addToken: (token: Token) => void;
  removeToken: (tokenId: string) => void;
  setGrid: (grid: GridConfig) => void;
  setMapUrl: (mapUrl: string | null) => void;
  setFog: (revealed: FogReveal[]) => void;
  setHp: (sheetId: string, hp: HpStat) => void;
  reset: () => void;
}

const empty: BoardState = {
  mapUrl: null,
  grid: { enabled: true, size: 50, color: '#cccccc' },
  fogOfWarRevealed: [],
  tokens: [],
};

export const useBoardStore = create<BoardStore>((set) => ({
  ...empty,
  hpBars: {},
  setBoard: (board) => set({ ...board }),
  setHp: (sheetId, hp) => set((s) => ({ hpBars: { ...s.hpBars, [sheetId]: hp } })),
  upsertTokenPosition: (tokenId, x, y) =>
    set((s) => ({ tokens: s.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) })),
  addToken: (token) =>
    set((s) => ({
      tokens: s.tokens.some((t) => t.id === token.id) ? s.tokens : [...s.tokens, token],
    })),
  removeToken: (tokenId) => set((s) => ({ tokens: s.tokens.filter((t) => t.id !== tokenId) })),
  setGrid: (grid) => set({ grid }),
  setMapUrl: (mapUrl) => set({ mapUrl }),
  setFog: (revealed) => set({ fogOfWarRevealed: revealed }),
  reset: () => set({ ...empty, hpBars: {} }),
}));
