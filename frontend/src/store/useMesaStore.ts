import { create } from 'zustand';
import { routeChatArrival, type DrawerKey } from '../board/chatRouting';
import type { ChatEntry } from './useChatStore';

export const PING_MS = 1400;
const MAX_TOASTS = 3;

export interface RollToast {
  id: string;
  entry: ChatEntry;
}

export interface MapPing {
  id: string;
  x: number;
  y: number;
  at: number;
  mine: boolean;
}

interface MesaState {
  drawer: DrawerKey | null;
  /** Ficha mostrada quando drawer === 'sheet'. */
  sheetId: string | null;
  unread: number;
  toasts: RollToast[];
  pings: MapPing[];
  /** Pedido para o canvas centralizar numa célula. */
  focus: { x: number; y: number; at: number } | null;
  /** Célula no centro da vista atual (para posicionar tokens novos). */
  viewCenter: { x: number; y: number };
  openDrawer: (key: DrawerKey, sheetId?: string) => void;
  toggleDrawer: (key: DrawerKey) => void;
  closeDrawer: () => void;
  receiveChat: (entry: ChatEntry, myUserId: string | undefined) => void;
  dismissToast: (id: string) => void;
  addPing: (x: number, y: number, mine: boolean, at?: number) => void;
  prunePings: (now: number) => void;
  requestFocus: (x: number, y: number) => void;
  setViewCenter: (x: number, y: number) => void;
  selectedTokenId: string | null;
  selectToken: (id: string | null) => void;
  reset: () => void;
}

const initial = {
  drawer: null,
  sheetId: null,
  unread: 0,
  toasts: [] as RollToast[],
  pings: [] as MapPing[],
  focus: null,
  viewCenter: { x: 0, y: 0 },
  selectedTokenId: null,
};

let seq = 0;

export const useMesaStore = create<MesaState>((set, get) => ({
  ...initial,
  openDrawer: (key, sheetId) =>
    set((s) => ({
      drawer: key,
      sheetId: key === 'sheet' ? (sheetId ?? s.sheetId) : s.sheetId,
      ...(key === 'chat' ? { unread: 0, toasts: [] } : {}),
    })),
  toggleDrawer: (key) => (get().drawer === key ? set({ drawer: null }) : get().openDrawer(key)),
  closeDrawer: () => set({ drawer: null }),
  receiveChat: (entry, myUserId) => {
    const route = routeChatArrival({ kind: entry.kind, fromMe: !!myUserId && entry.userId === myUserId }, get().drawer);
    if (route.openChat) get().openDrawer('chat');
    if (route.toast || route.unread) {
      set((s) => ({
        unread: route.unread ? s.unread + 1 : s.unread,
        toasts: route.toast ? [...s.toasts, { id: `t-${++seq}`, entry }].slice(-MAX_TOASTS) : s.toasts,
      }));
    }
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  addPing: (x, y, mine, at = performance.now()) => set((s) => ({ pings: [...s.pings, { id: `p-${++seq}`, x, y, at, mine }] })),
  prunePings: (now) => set((s) => ({ pings: s.pings.filter((p) => now - p.at < PING_MS) })),
  requestFocus: (x, y) => set({ focus: { x, y, at: Date.now() } }),
  setViewCenter: (x, y) => set({ viewCenter: { x, y } }),
  selectToken: (id) => set({ selectedTokenId: id }),
  reset: () => set({ ...initial, toasts: [], pings: [] }),
}));
