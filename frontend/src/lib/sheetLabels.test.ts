import { describe, expect, it } from 'vitest';
import { sheetSystemLabel } from './sheetLabels';

describe('sheetSystemLabel', () => {
  it('reconhece D&D 5e pelo template ou pelos nomes de sistema usados no backend e no assistente', () => {
    expect(sheetSystemLabel({ templateKey: 'dnd5e', system: 'GENERIC' })).toBe('D&D 5e');
    expect(sheetSystemLabel({ templateKey: 'custom', system: 'DND_5E' })).toBe('D&D 5e');
    expect(sheetSystemLabel({ templateKey: 'custom', system: 'D&D 5e' })).toBe('D&D 5e');
  });

  it('usa "Sistema próprio" para GENERIC ou vazio, e o nome do sistema nos demais', () => {
    expect(sheetSystemLabel({ templateKey: 'custom', system: 'GENERIC' })).toBe('Sistema próprio');
    expect(sheetSystemLabel({ templateKey: 'custom', system: '' })).toBe('Sistema próprio');
    expect(sheetSystemLabel({ templateKey: 'tpl-1', system: 'Tormenta20' })).toBe('Tormenta20');
  });
});
