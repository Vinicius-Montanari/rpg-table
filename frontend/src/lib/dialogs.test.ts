import { beforeEach, describe, expect, it } from 'vitest';
import { askConfirm, askText, useDialogStore } from './dialogs';

const store = () => useDialogStore.getState();

describe('diálogos', () => {
  beforeEach(() => useDialogStore.setState({ current: null, queue: [] }));

  it('askConfirm resolve true ao confirmar e libera o diálogo', async () => {
    const answer = askConfirm({ title: 'Excluir ficha?', destructive: true });
    const current = store().current!;
    expect(current.kind).toBe('confirm');
    store().settle(current.id, true);
    await expect(answer).resolves.toBe(true);
    expect(store().current).toBeNull();
  });

  it('askText devolve o texto aparado', async () => {
    const answer = askText({ title: 'Novo monstro', label: 'Nome' });
    store().settle(store().current!.id, '  Goblin  ');
    await expect(answer).resolves.toBe('Goblin');
  });

  it('askText devolve null ao cancelar ou com texto vazio', async () => {
    const cancelled = askText({ title: 'A', label: 'Nome' });
    store().settle(store().current!.id, null);
    await expect(cancelled).resolves.toBeNull();

    const blank = askText({ title: 'B', label: 'Nome' });
    store().settle(store().current!.id, '   ');
    await expect(blank).resolves.toBeNull();
  });

  it('enfileira pedidos e ignora settle de um id que já saiu', async () => {
    const first = askConfirm({ title: 'Primeiro' });
    const second = askConfirm({ title: 'Segundo' });
    const firstId = store().current!.id;

    store().settle(firstId, true);
    store().settle(firstId, false); // o Radix fecha e chama de novo: não pode responder o segundo
    expect(store().current?.title).toBe('Segundo');
    await expect(first).resolves.toBe(true);

    store().settle(store().current!.id, false);
    await expect(second).resolves.toBe(false);
  });
});
