import type { BoardState } from '../models/board.model.js';
import { combatView, noCombat, type CombatView } from '../combat/combat.js';

export type BoardForViewer = Omit<BoardState, 'combat'> & { combat: CombatView };

export function hiddenIds(board: BoardState): Set<string> {
  return new Set(board.tokens.filter((t) => t.hidden).map((t) => t.id));
}

/** O tabuleiro que um membro pode receber: jogador não vê token oculto. */
export function boardForViewer(board: BoardState, isGm: boolean): BoardForViewer {
  const hidden = hiddenIds(board);
  return {
    ...board,
    tokens: isGm ? board.tokens : board.tokens.filter((t) => !t.hidden),
    combat: combatView(board.combat ?? noCombat(), hidden, isGm),
  };
}
