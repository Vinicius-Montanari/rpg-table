import { beforeEach, describe, expect, it } from 'vitest';
import { useSheetCache } from './useSheetCache';
import type { CharacterSheet } from '../types';

const sheet: CharacterSheet = {
  _id: 's1',
  campaignId: 'c1',
  ownerId: 'u1',
  name: 'Lyra',
  system: 'DND_5E',
  templateKey: 'dnd5e',
  isPublic: false,
  sections: [{ id: 'itens', title: 'Itens', fields: [{ id: 'po', label: 'Poção', type: 'item', quantity: 2 }] }],
  attributes: {},
  derivedStats: { hp: { current: 10, max: 10 } },
  inventory: [],
  customData: {},
};

describe('useSheetCache', () => {
  beforeEach(() => useSheetCache.getState().reset());

  it('patchField atualiza o campo e registra o último patch', () => {
    useSheetCache.getState().put(sheet);
    const next = useSheetCache.getState().patchField('s1', 'po', { quantity: 1 });
    expect(next?.sections[0].fields[0].quantity).toBe(1);
    expect(useSheetCache.getState().sheets.s1.sections[0].fields[0].quantity).toBe(1);
    expect(useSheetCache.getState().lastPatch).toMatchObject({ sheetId: 's1', fieldId: 'po', patch: { quantity: 1 } });
  });

  it('patchField em ficha fora do cache devolve null', () => {
    expect(useSheetCache.getState().patchField('nada', 'po', { quantity: 1 })).toBeNull();
  });
});
