import { describe, expect, it } from 'vitest';
import { groupCheckCommands, monsterActions, monsterStat, parseBonus, planMonsterAttack } from './monsterActions';
import type { CharacterSheet, Monster } from '../types';

const goblin: Monster = {
  _id: 'm1',
  campaignId: 'c',
  ownerId: 'gm',
  name: 'Goblin',
  kind: 'monster',
  imageUrl: null,
  stats: [
    { label: 'CA', value: 15 },
    { label: 'PV', value: '7' },
  ],
  spells: [{ name: 'Fuga ágil' }],
  attacks: [
    { name: 'Cimitarra', bonus: '+4', damage: '1d6 + 2' },
    { name: 'Arco curto', bonus: 'quatro', damage: '1d6+2' },
  ],
  customFields: [],
  createdAt: '2026-09-15T00:00:00Z',
};

const sheet = (name: string, label: string, modifier: number): CharacterSheet => ({
  _id: name,
  campaignId: 'c',
  ownerId: name,
  name,
  system: 'DND_5E',
  templateKey: 'dnd5e',
  isPublic: false,
  sections: [{ id: 'p', title: 'Perícias', fields: [{ id: `k-${name}`, label, type: 'skill', modifier }] }],
  attributes: {},
  derivedStats: { hp: { current: 1, max: 1 } },
  inventory: [],
  customData: {},
});

describe('ações de monstro', () => {
  it('parseBonus aceita +4, -1 e vazio', () => {
    expect(parseBonus('+4')).toBe(4);
    expect(parseBonus(' -1 ')).toBe(-1);
    expect(parseBonus(undefined)).toBe(0);
    expect(parseBonus('quatro')).toBeNull();
  });

  it('planMonsterAttack rola acerto e dano com o nome do monstro', () => {
    expect(planMonsterAttack('Goblin', goblin.attacks[0], { mode: 'adv', secret: false })).toEqual({
      ok: true,
      commands: [
        { content: '/r 2d20kh1+4', label: 'Goblin: Cimitarra — acerto' },
        { content: '/r 1d6+2', label: 'Goblin: Cimitarra — dano' },
      ],
    });
    expect(planMonsterAttack('Goblin', goblin.attacks[1], { mode: 'norm', secret: false }).ok).toBe(false);
  });

  it('monsterActions lista ataques e magias; magia vira mensagem', () => {
    const actions = monsterActions(goblin);
    expect(actions.map((a) => a.label)).toEqual(['Cimitarra', 'Arco curto', 'Fuga ágil']);
    expect(actions[2].plan({ mode: 'norm', secret: false })).toEqual({ ok: true, commands: [{ content: 'Goblin lançou Fuga ágil' }] });
  });

  it('monsterStat encontra o status ignorando acento e caixa', () => {
    expect(monsterStat(goblin, ['ca'])).toBe('15');
    expect(monsterStat(goblin, ['HP', 'PV'])).toBe('7');
    expect(monsterStat(goblin, ['Deslocamento'])).toBeNull();
  });

  it('groupCheckCommands rola a perícia de cada ficha em segredo', () => {
    const commands = groupCheckCommands([sheet('Lyra', 'Percepção', 3), sheet('Borin', 'Percepção (SAB)', 1), sheet('Kael', 'Atletismo', 5)], 'Percepção');
    expect(commands).toEqual([
      { content: '/gmroll 1d20+3', label: 'Lyra — Percepção' },
      { content: '/gmroll 1d20+1', label: 'Borin — Percepção' },
      { content: '/gmroll 1d20', label: 'Kael — Percepção' },
    ]);
  });
});
