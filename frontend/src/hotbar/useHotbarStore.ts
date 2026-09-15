import { create } from 'zustand';
import { emptyHotbar, type Hotbar } from './model';
import type { RollMode } from './actions';

export const SAVE_DEBOUNCE_MS = 800;

type Persist = (hotbar: Hotbar) => void | Promise<void>;

interface HotbarState {
  /** Ficha dona da barra (a do jogador nesta mesa). */
  sheetId: string | null;
  hotbar: Hotbar;
  editing: boolean;
  /** Vale para a bandeja e para os testes de d20 da barra. */
  mode: RollMode;
  secret: boolean;
  persist: Persist | null;
  bind: (sheetId: string | null, hotbar: Hotbar, persist: Persist | null) => void;
  update: (fn: (hb: Hotbar) => Hotbar) => void;
  flush: () => void;
  setEditing: (editing: boolean) => void;
  setMode: (mode: RollMode) => void;
  setSecret: (secret: boolean) => void;
  reset: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useHotbarStore = create<HotbarState>((set, get) => ({
  sheetId: null,
  hotbar: emptyHotbar(),
  editing: false,
  mode: 'norm',
  secret: false,
  persist: null,
  bind: (sheetId, hotbar, persist) => {
    get().flush();
    set({ sheetId, hotbar, persist, editing: false });
  },
  update: (fn) => {
    const current = get().hotbar;
    const next = fn(current);
    if (next === current) return;
    set({ hotbar: next });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void get().persist?.(get().hotbar);
    }, SAVE_DEBOUNCE_MS);
  },
  flush: () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    void get().persist?.(get().hotbar);
  },
  setEditing: (editing) => set({ editing }),
  setMode: (mode) => set({ mode }),
  setSecret: (secret) => set({ secret }),
  reset: () => {
    if (timer) clearTimeout(timer);
    timer = null;
    set({ sheetId: null, hotbar: emptyHotbar(), editing: false, mode: 'norm', secret: false, persist: null });
  },
}));
