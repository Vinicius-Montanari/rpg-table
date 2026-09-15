import { describe, expect, it } from 'vitest';
import { canEditHotbar } from './turnLock';

describe('canEditHotbar', () => {
  it('fora de combate, editar é livre', () => {
    expect(canEditHotbar({ combatActive: false, isMyTurn: false })).toBe(true);
  });

  it('em combate, só no próprio turno', () => {
    expect(canEditHotbar({ combatActive: true, isMyTurn: true })).toBe(true);
    expect(canEditHotbar({ combatActive: true, isMyTurn: false })).toBe(false);
  });
});
