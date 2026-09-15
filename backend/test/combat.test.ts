import { describe, expect, it } from 'vitest';
import { activeTokenId, combatView, nextTurn, noCombat, removeFromCombat, setScore, startCombat } from '../src/combat/combat.js';
import { monsterInitiative, sheetInitiative } from '../src/combat/initiative.js';
import { boardForViewer } from '../src/board/visibility.js';
import type { CharacterSheet } from '../src/models/sheet.model.js';
import type { Monster } from '../src/models/monster.model.js';
import { defaultBoard } from '../src/models/board.model.js';

const entries = [
  { tokenId: 'a', score: 12 },
  { tokenId: 'b', score: 19 },
  { tokenId: 'c', score: 12 },
];

describe('combate', () => {
  it('startCombat ordena por iniciativa, mantém empate na ordem de entrada e começa na rodada 1', () => {
    const c = startCombat(entries);
    expect(c.order.map((e) => e.tokenId)).toEqual(['b', 'a', 'c']);
    expect(c).toMatchObject({ active: true, round: 1, turn: 0 });
    expect(activeTokenId(c)).toBe('b');
    expect(startCombat([])).toEqual(noCombat());
  });

  it('nextTurn avança e soma rodada ao voltar ao início', () => {
    let c = startCombat(entries);
    c = nextTurn(nextTurn(c));
    expect(activeTokenId(c)).toBe('c');
    c = nextTurn(c);
    expect(c).toMatchObject({ turn: 0, round: 2 });
    expect(nextTurn(noCombat())).toEqual(noCombat());
  });

  it('setScore reordena mantendo o mesmo token na vez', () => {
    const c = setScore(nextTurn(startCombat(entries)), 'c', 25);
    expect(c.order.map((e) => e.tokenId)).toEqual(['c', 'b', 'a']);
    expect(activeTokenId(c)).toBe('a');
  });

  it('removeFromCombat ajusta o turno e encerra quando esvazia', () => {
    const base = nextTurn(startCombat(entries)); // vez de 'a' (índice 1)
    expect(activeTokenId(removeFromCombat(base, 'b'))).toBe('a');
    const lastTurn = nextTurn(base); // vez de 'c' (último)
    expect(removeFromCombat(lastTurn, 'c')).toMatchObject({ turn: 0, round: 2 });
    expect(removeFromCombat(startCombat([{ tokenId: 'x', score: 1 }]), 'x')).toEqual(noCombat());
  });

  it('combatView esconde tokens ocultos do jogador, inclusive a vez', () => {
    const c = startCombat(entries); // vez de 'b'
    const hidden = new Set(['b']);
    expect(combatView(c, hidden, true).activeTokenId).toBe('b');
    const player = combatView(c, hidden, false);
    expect(player.order.map((e) => e.tokenId)).toEqual(['a', 'c']);
    expect(player).toMatchObject({ activeTokenId: null, turn: -1 });
    expect(combatView(nextTurn(c), hidden, false)).toMatchObject({ activeTokenId: 'a', turn: 0 });
  });
});

describe('iniciativa', () => {
  const sheet = (fields: CharacterSheet['sections'][number]['fields'], attributes: CharacterSheet['attributes'] = {}): CharacterSheet => ({
    _id: 's',
    campaignId: 'c',
    ownerId: 'u',
    name: 'X',
    system: 'DND_5E',
    templateKey: 'dnd5e',
    isPublic: false,
    sections: [{ id: 'x', title: 'X', fields }],
    attributes,
    derivedStats: { hp: { current: 1, max: 1 } },
    inventory: [],
    customData: {},
  });

  it('ficha: campo Iniciativa, senão modificador de Destreza', () => {
    expect(sheetInitiative(sheet([{ id: 'iniciativa', label: 'Iniciativa', type: 'number', value: 4 }]))).toBe(4);
    expect(sheetInitiative(sheet([{ id: 'destreza', label: 'Destreza', type: 'attribute', value: 16, modifier: 3 }]))).toBe(3);
    expect(sheetInitiative(sheet([{ id: 'attr_des', label: 'DES', type: 'attribute', value: 14, modifier: 2 }]))).toBe(2);
    expect(sheetInitiative(sheet([], { DES: { value: 12, modifier: 1 } }))).toBe(1);
    expect(sheetInitiative(sheet([]))).toBe(0);
  });

  it('monstro: Iniciativa é modificador; DES alta é valor de atributo', () => {
    const monster = (stats: Monster['stats']) => ({ stats }) as Monster;
    expect(monsterInitiative(monster([{ label: 'Iniciativa', value: '+2' }]))).toBe(2);
    expect(monsterInitiative(monster([{ label: 'DES', value: 14 }]))).toBe(2);
    expect(monsterInitiative(monster([{ label: 'Destreza', value: '+3' }]))).toBe(3);
    expect(monsterInitiative(monster([{ label: 'CA', value: 15 }]))).toBe(0);
  });
});

describe('boardForViewer', () => {
  it('jogador não recebe token oculto nem a entrada dele no combate', () => {
    const board = defaultBoard();
    board.tokens = [
      { id: 'pc', name: 'Lyra', imageUrl: '', x: 1, y: 1, ownerId: 'u1' },
      { id: 'boss', name: 'Bugbear', imageUrl: '', x: 5, y: 5, ownerId: 'gm', hidden: true },
    ];
    board.combat = startCombat([
      { tokenId: 'pc', score: 10 },
      { tokenId: 'boss', score: 15 },
    ]);
    const player = boardForViewer(board, false);
    expect(player.tokens.map((t) => t.id)).toEqual(['pc']);
    expect(player.combat.order.map((e) => e.tokenId)).toEqual(['pc']);
    expect(boardForViewer(board, true).tokens).toHaveLength(2);
    expect(boardForViewer(defaultBoard(), false).combat).toEqual({ ...noCombat(), activeTokenId: null, turn: -1 });
  });
});
