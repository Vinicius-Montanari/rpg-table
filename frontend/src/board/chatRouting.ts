import type { ChatKind } from '../store/useChatStore';

export type DrawerKey = 'sheet' | 'chat' | 'sheets' | 'bestiary' | 'notes';

export interface ChatRoute {
  openChat: boolean;
  toast: boolean;
  unread: boolean;
}

/** Decide o que a chegada de uma entrada do chat faz na mesa (spec 5.1). */
export function routeChatArrival(arrival: { kind: ChatKind; fromMe: boolean }, drawer: DrawerKey | null): ChatRoute {
  if (arrival.fromMe || drawer === 'chat') return { openChat: false, toast: false, unread: false };
  if (arrival.kind !== 'dice' && drawer === null) return { openChat: true, toast: false, unread: false };
  return { openChat: false, toast: true, unread: true };
}
