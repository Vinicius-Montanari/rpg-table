import { create } from 'zustand';

export type ChatKind = 'chat' | 'dice' | 'whisper';

export interface ChatEntry {
  id: string;
  kind: ChatKind;
  username: string;
  content: string;
  userId?: string;
  formula?: string;
  total?: number;
  rolls?: number[];
  /** Nome da ação que gerou a rolagem ("Adaga — acerto"). */
  label?: string;
  /** Rolagem /gmroll: só quem rolou e o mestre recebem. */
  secret?: boolean;
  to?: string; // destinatário (whisper)
}

interface ChatState {
  messages: ChatEntry[];
  add: (entry: ChatEntry) => void;
  setHistory: (entries: ChatEntry[]) => void;
  reset: () => void;
}

let seq = 0;
export const nextId = () => `m-${++seq}`;

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  add: (entry) => set((s) => ({ messages: [...s.messages, entry].slice(-200) })),
  setHistory: (entries) => set({ messages: entries }),
  reset: () => set({ messages: [] }),
}));
