import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyHotbar, setSlot } from './model';
import { SAVE_DEBOUNCE_MS, useHotbarStore } from './useHotbarStore';

describe('useHotbarStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useHotbarStore.getState().reset();
  });
  afterEach(() => vi.useRealTimers());

  it('salva uma vez, com a última versão, depois do debounce', () => {
    const persist = vi.fn();
    useHotbarStore.getState().bind('s1', emptyHotbar(), persist);
    useHotbarStore.getState().update((hb) => setSlot(hb, 0, 0, { type: 'field', fieldId: 'a' }));
    useHotbarStore.getState().update((hb) => setSlot(hb, 0, 1, { type: 'field', fieldId: 'b' }));
    expect(persist).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(persist.mock.calls[0][0].pages[0].slots.slice(0, 2)).toEqual([
      { type: 'field', fieldId: 'a' },
      { type: 'field', fieldId: 'b' },
    ]);
  });

  it('update que não muda nada não agenda salvamento', () => {
    const persist = vi.fn();
    useHotbarStore.getState().bind('s1', emptyHotbar(), persist);
    useHotbarStore.getState().update((hb) => hb);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(persist).not.toHaveBeenCalled();
  });

  it('bind de outra ficha salva a pendência da anterior antes de trocar', () => {
    const first = vi.fn();
    useHotbarStore.getState().bind('s1', emptyHotbar(), first);
    useHotbarStore.getState().update((hb) => setSlot(hb, 0, 0, { type: 'field', fieldId: 'a' }));
    useHotbarStore.getState().bind('s2', emptyHotbar(), vi.fn());
    expect(first).toHaveBeenCalledTimes(1);
    expect(useHotbarStore.getState().sheetId).toBe('s2');
  });
});
