import type { Campaign } from '../types';
import type { TurnContext } from './turnLock';

/** Estado do turno usado pela trava da barra. Sem combate nesta etapa; a etapa 4 lê a iniciativa. */
export function useTurnContext(_campaign: Campaign): TurnContext {
  return { combatActive: false, isMyTurn: false };
}
