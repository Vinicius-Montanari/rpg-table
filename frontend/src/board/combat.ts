import type { CombatView, Token } from '../types';

export function isMyTurn(combat: CombatView | null, tokens: Token[], userId: string): boolean {
  if (!combat?.active || !combat.activeTokenId) return false;
  return tokens.find((t) => t.id === combat.activeTokenId)?.ownerId === userId;
}

/** Turnos até a vez de algum token da pessoa: 0 = agora; null = não participa ou a vez é de um oculto. */
export function turnsUntilMine(combat: CombatView | null, tokens: Token[], userId: string): number | null {
  if (!combat?.active || combat.turn < 0 || combat.order.length === 0) return null;
  const mine = new Set(tokens.filter((t) => t.ownerId === userId).map((t) => t.id));
  for (let step = 0; step < combat.order.length; step++) {
    const entry = combat.order[(combat.turn + step) % combat.order.length];
    if (mine.has(entry.tokenId)) return step;
  }
  return null;
}
