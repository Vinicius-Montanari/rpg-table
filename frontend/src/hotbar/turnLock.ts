export interface TurnContext {
  combatActive: boolean;
  isMyTurn: boolean;
}

/** Em combate, a barra só é editada no próprio turno. Usar é sempre permitido. */
export function canEditHotbar(ctx: TurnContext): boolean {
  return !ctx.combatActive || ctx.isMyTurn;
}
