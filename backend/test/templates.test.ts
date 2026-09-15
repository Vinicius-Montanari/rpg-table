import { describe, expect, it } from 'vitest';
import { dnd5eTemplate } from '../src/sheets/templates.js';

describe('template D&D 5e', () => {
  const sections = dnd5eTemplate();
  const byId = (id: string) => sections.find((s) => s.id === id);

  it('tem seções vazias de Ataques, Magias e Itens para campos roláveis', () => {
    expect(byId('ataques')?.fields).toEqual([]);
    expect(byId('magias')?.fields).toEqual([]);
    expect(byId('itens')?.fields).toEqual([]);
  });

  it('tem espaços de magia do 1º ao 9º nível', () => {
    const slots = byId('espacos_de_magia')!.fields;
    expect(slots).toHaveLength(9);
    expect(slots[0]).toEqual({ id: 'espacos_nivel_1', label: '1º nível', type: 'resource', value: 0, max: 0, spellSlotLevel: 1 });
    expect(slots.map((f) => f.spellSlotLevel)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
