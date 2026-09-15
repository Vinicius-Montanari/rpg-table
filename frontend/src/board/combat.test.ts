import { describe, expect, it } from 'vitest';
import { isMyTurn, turnsUntilMine } from './combat';
import type { CombatView, Token } from '../types';

const tokens: Token[] = [
  { id: 'pc', name: 'Lyra', imageUrl: '', x: 0, y: 0, ownerId: 'eu' },
  { id: 'orc', name: 'Orc', imageUrl: '', x: 0, y: 0, ownerId: 'gm' },
  { id: 'pc2', name: 'Borin', imageUrl: '', x: 0, y: 0, ownerId: 'outro' },
];
const view = (turn: number, activeTokenId: string | null): CombatView => ({
  active: true,
  round: 2,
  turn,
  activeTokenId,
  order: [
    { tokenId: 'orc', score: 18 },
    { tokenId: 'pc2', score: 14 },
    { tokenId: 'pc', score: 9 },
  ],
});

describe('turnos', () => {
  it('isMyTurn só quando o token da vez é meu', () => {
    expect(isMyTurn(view(2, 'pc'), tokens, 'eu')).toBe(true);
    expect(isMyTurn(view(0, 'orc'), tokens, 'eu')).toBe(false);
    expect(isMyTurn(null, tokens, 'eu')).toBe(false);
  });

  it('turnsUntilMine conta a partir da vez atual e dá a volta', () => {
    expect(turnsUntilMine(view(0, 'orc'), tokens, 'eu')).toBe(2);
    expect(turnsUntilMine(view(2, 'pc'), tokens, 'eu')).toBe(0);
    expect(turnsUntilMine(view(-1, null), tokens, 'eu')).toBeNull();
    expect(turnsUntilMine(view(0, 'orc'), tokens, 'ninguem')).toBeNull();
  });
});
