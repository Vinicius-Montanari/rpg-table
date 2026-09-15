import { describe, expect, it } from 'vitest';
import { toPartyMember } from '../src/sheets/party.js';
import type { CharacterSheet } from '../src/models/sheet.model.js';

function sheet(partial: Partial<CharacterSheet>): CharacterSheet {
  return {
    _id: 'sheet-1',
    campaignId: 'c1',
    ownerId: 'u1',
    name: 'Lyra',
    system: 'DND_5E',
    templateKey: 'dnd5e',
    isPublic: false,
    sections: [],
    attributes: {},
    derivedStats: { hp: { current: 18, max: 22 } },
    inventory: [],
    customData: {},
    ...partial,
  };
}

describe('toPartyMember', () => {
  it('resume a ficha do template D&D: raça · classe, CA e PV', () => {
    const m = toPartyMember(
      sheet({
        sections: [
          { id: 'detalhes', title: 'Detalhes', fields: [
            { id: 'classe_e_nivel', label: 'Classe e Nível', type: 'text', value: 'Maga 3' },
            { id: 'raca', label: 'Raça', type: 'text', value: 'Elfa' },
          ] },
          { id: 'combate', title: 'Combate', fields: [{ id: 'classe_de_armadura', label: 'Classe de Armadura', type: 'number', value: 13 }] },
        ],
      }),
    );
    expect(m).toEqual({ sheetId: 'sheet-1', ownerId: 'u1', name: 'Lyra', summary: 'Elfa · Maga 3', ac: 13, hp: { current: 18, max: 22 }, hpPercent: 82 });
  });

  it('entende a ficha do assistente e tira o texto entre parênteses', () => {
    const m = toPartyMember(
      sheet({
        sections: [{ id: 'sec_traits', title: 'Características', fields: [
          { id: 't_race', label: 'Raça', type: 'text', value: 'Anão (Visão no escuro, Resiliência)' },
          { id: 't_class', label: 'Classe', type: 'text', value: 'Guerreiro (Dado de Vida: 1d10)' },
        ] }],
      }),
    );
    expect(m.summary).toBe('Anão · Guerreiro');
    expect(m.ac).toBeNull();
  });

  it('sem PV máximo, o percentual é null', () => {
    expect(toPartyMember(sheet({ derivedStats: { hp: { current: 0, max: 0 } } })).hpPercent).toBeNull();
  });
});
