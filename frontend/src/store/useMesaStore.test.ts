import { beforeEach, describe, expect, it } from 'vitest';
import { useMesaStore } from './useMesaStore';
import type { ChatEntry } from './useChatStore';

const s = () => useMesaStore.getState();
const entry = (kind: ChatEntry['kind'], userId = 'outro'): ChatEntry => ({ id: `m-${Math.random()}`, kind, username: 'Borin', content: 'oi', userId });

describe('useMesaStore', () => {
  beforeEach(() => s().reset());

  it('toggleDrawer abre e fecha a mesma gaveta; openDrawer troca', () => {
    s().toggleDrawer('chat');
    expect(s().drawer).toBe('chat');
    s().openDrawer('sheet', 'sheet-1');
    expect(s()).toMatchObject({ drawer: 'sheet', sheetId: 'sheet-1' });
    s().toggleDrawer('sheet');
    expect(s().drawer).toBeNull();
  });

  it('abrir o chat zera as não lidas e limpa os toasts', () => {
    s().openDrawer('sheet', 's1');
    s().receiveChat(entry('dice'), 'eu');
    expect(s().unread).toBe(1);
    expect(s().toasts).toHaveLength(1);
    s().openDrawer('chat');
    expect(s().unread).toBe(0);
    expect(s().toasts).toHaveLength(0);
  });

  it('mensagem de outra pessoa com nada aberto abre o chat', () => {
    s().receiveChat(entry('chat'), 'eu');
    expect(s().drawer).toBe('chat');
  });

  it('mensagem própria não muda nada', () => {
    s().receiveChat(entry('chat', 'eu'), 'eu');
    expect(s()).toMatchObject({ drawer: null, unread: 0, toasts: [] });
  });

  it('guarda no máximo 3 toasts e dismissToast remove', () => {
    for (let i = 0; i < 5; i++) s().receiveChat(entry('dice'), 'eu');
    expect(s().toasts).toHaveLength(3);
    s().dismissToast(s().toasts[0].id);
    expect(s().toasts).toHaveLength(2);
  });

  it('prunePings remove sinais com mais de 1400ms', () => {
    s().addPing(10, 20, true, 1000);
    s().addPing(30, 40, false, 2000);
    s().prunePings(2500);
    expect(s().pings.map((p) => p.x)).toEqual([30]);
  });

  it('requestFocus registra o ponto e setViewCenter guarda o centro', () => {
    s().requestFocus(4, 7);
    expect(s().focus).toMatchObject({ x: 4, y: 7 });
    s().setViewCenter(12, 9);
    expect(s().viewCenter).toEqual({ x: 12, y: 9 });
  });

  it('selectToken guarda e limpa a seleção', () => {
    s().selectToken('orc');
    expect(s().selectedTokenId).toBe('orc');
    s().reset();
    expect(s().selectedTokenId).toBeNull();
  });
});
