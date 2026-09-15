import { isMyTurn } from '../board/combat';
import { useAuthStore } from '../store/useAuthStore';
import { useBoardStore } from '../store/useBoardStore';
import type { Campaign } from '../types';
import type { TurnContext } from './turnLock';

/** Estado do turno para a trava da barra. O mestre nunca fica travado. */
export function useTurnContext(campaign: Campaign): TurnContext {
  const combat = useBoardStore((s) => s.combat);
  const tokens = useBoardStore((s) => s.tokens);
  const userId = useAuthStore((s) => s.user?.id ?? '');
  if (campaign.role === 'GM') return { combatActive: false, isMyTurn: true };
  return { combatActive: !!combat?.active, isMyTurn: isMyTurn(combat, tokens, userId) };
}
