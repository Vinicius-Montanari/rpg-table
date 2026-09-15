/** Regras de combate por iniciativa — módulo puro. */

export interface CombatEntry {
  tokenId: string;
  score: number;
}

export interface CombatState {
  active: boolean;
  round: number;
  /** Índice em `order` de quem está na vez. */
  turn: number;
  order: CombatEntry[];
}

/** O combate como um membro da mesa o vê (sem tokens ocultos, para jogadores). */
export interface CombatView extends CombatState {
  activeTokenId: string | null;
}

export function noCombat(): CombatState {
  return { active: false, round: 0, turn: 0, order: [] };
}

/** Maior iniciativa primeiro; empate mantém a ordem recebida. */
function sortByScore(entries: CombatEntry[]): CombatEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.score - a.entry.score || a.index - b.index)
    .map(({ entry }) => entry);
}

export function startCombat(entries: CombatEntry[]): CombatState {
  if (entries.length === 0) return noCombat();
  return { active: true, round: 1, turn: 0, order: sortByScore(entries) };
}

export function activeTokenId(state: CombatState): string | null {
  return state.active ? (state.order[state.turn]?.tokenId ?? null) : null;
}

export function nextTurn(state: CombatState): CombatState {
  if (!state.active || state.order.length === 0) return state;
  const turn = state.turn + 1;
  return turn >= state.order.length ? { ...state, turn: 0, round: state.round + 1 } : { ...state, turn };
}

export function setScore(state: CombatState, tokenId: string, score: number): CombatState {
  if (!state.active) return state;
  const current = activeTokenId(state);
  const order = sortByScore(state.order.map((e) => (e.tokenId === tokenId ? { ...e, score } : e)));
  return { ...state, order, turn: Math.max(0, order.findIndex((e) => e.tokenId === current)) };
}

export function removeFromCombat(state: CombatState, tokenId: string): CombatState {
  const index = state.order.findIndex((e) => e.tokenId === tokenId);
  if (index < 0) return state;
  const order = state.order.filter((_, i) => i !== index);
  if (order.length === 0) return noCombat();
  let { turn, round } = state;
  if (index < turn) turn -= 1;
  else if (index === turn && turn >= order.length) {
    turn = 0;
    round += 1;
  }
  return { ...state, order, turn, round };
}

export function combatView(state: CombatState, hiddenTokenIds: Set<string>, isGm: boolean): CombatView {
  const active = activeTokenId(state);
  if (isGm) return { ...state, activeTokenId: active };
  const order = state.order.filter((e) => !hiddenTokenIds.has(e.tokenId));
  const visibleActive = active && !hiddenTokenIds.has(active) ? active : null;
  return { ...state, order, turn: visibleActive ? order.findIndex((e) => e.tokenId === visibleActive) : -1, activeTokenId: visibleActive };
}
