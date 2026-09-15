import { describe, expect, it } from 'vitest';
import { hotkeyTarget } from './hotkeys';

const key = (code: string, extra: Partial<{ shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ code, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...extra });

describe('hotkeyTarget', () => {
  it('1 a 9 e 0 usam os espaços 0 a 9', () => {
    expect(hotkeyTarget(key('Digit1'))).toEqual({ kind: 'slot', index: 0 });
    expect(hotkeyTarget(key('Digit0'))).toEqual({ kind: 'slot', index: 9 });
  });

  it('Shift+1 a 5 trocam de página; Shift+6 não faz nada', () => {
    expect(hotkeyTarget(key('Digit3', { shiftKey: true }))).toEqual({ kind: 'page', index: 2 });
    expect(hotkeyTarget(key('Digit6', { shiftKey: true }))).toBeNull();
  });

  it('ignora outras teclas e combinações com Ctrl, Alt ou Meta', () => {
    expect(hotkeyTarget(key('KeyA'))).toBeNull();
    expect(hotkeyTarget(key('Digit1', { ctrlKey: true }))).toBeNull();
    expect(hotkeyTarget(key('Numpad1'))).toBeNull();
  });
});
