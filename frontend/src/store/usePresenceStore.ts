import { create } from 'zustand';

export interface OnlineUser {
  userId: string;
  username: string;
}

interface PresenceState {
  online: OnlineUser[];
  setOnline: (online: OnlineUser[]) => void;
  reset: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  online: [],
  setOnline: (online) => set({ online }),
  reset: () => set({ online: [] }),
}));
