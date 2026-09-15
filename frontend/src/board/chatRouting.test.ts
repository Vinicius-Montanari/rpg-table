import { describe, expect, it } from 'vitest';
import { routeChatArrival } from './chatRouting';

describe('routeChatArrival', () => {
  it('mensagem de outra pessoa com nada aberto abre o chat', () => {
    expect(routeChatArrival({ kind: 'chat', fromMe: false }, null)).toEqual({ openChat: true, toast: false, unread: false });
    expect(routeChatArrival({ kind: 'whisper', fromMe: false }, null)).toEqual({ openChat: true, toast: false, unread: false });
  });

  it('mensagem com outra gaveta aberta vira toast e não lida', () => {
    expect(routeChatArrival({ kind: 'chat', fromMe: false }, 'sheet')).toEqual({ openChat: false, toast: true, unread: true });
  });

  it('rolagem nunca abre o chat', () => {
    expect(routeChatArrival({ kind: 'dice', fromMe: false }, null)).toEqual({ openChat: false, toast: true, unread: true });
  });

  it('com o chat aberto ou mensagem própria, nada acontece', () => {
    const none = { openChat: false, toast: false, unread: false };
    expect(routeChatArrival({ kind: 'dice', fromMe: false }, 'chat')).toEqual(none);
    expect(routeChatArrival({ kind: 'chat', fromMe: true }, null)).toEqual(none);
  });
});
