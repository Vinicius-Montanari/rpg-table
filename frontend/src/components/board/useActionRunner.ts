import { useCallback } from 'react';
import { updateSheet } from '../../api/client';
import { findFieldById, planFieldAction, planMacro, spendPatch, type ActionPlan } from '../../hotbar/actions';
import type { HotbarSlot } from '../../hotbar/model';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { emitSendMessage } from '../../realtime/socket';
import { useAuthStore } from '../../store/useAuthStore';
import { useSheetCache } from '../../store/useSheetCache';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';

/** Executa uma ação da barra: manda os comandos ao chat e grava o que foi gasto na ficha. */
export function useActionRunner(campaignId: string) {
  const token = useAuthStore((s) => s.token)!;

  return useCallback(
    async (slot: HotbarSlot) => {
      const { sheetId, mode, secret } = useHotbarStore.getState();
      const sheet = sheetId ? useSheetCache.getState().sheets[sheetId] : undefined;
      if (!sheetId || !sheet) return;

      let plan: ActionPlan;
      if (slot.type === 'macro') {
        plan = planMacro(slot, { secret });
      } else {
        const field = findFieldById(sheet.sections, slot.fieldId);
        if (!field) {
          toast.error('Esta ação não existe mais na ficha.');
          return;
        }
        plan = planFieldAction(field, { sections: sheet.sections, mode, secret });
      }
      if (!plan.ok) {
        toast.error(plan.reason);
        return;
      }

      for (const command of plan.commands) emitSendMessage(campaignId, command.content, command.label);
      if (!plan.spend) return;

      const target = findFieldById(sheet.sections, plan.spend.fieldId);
      const next = target ? useSheetCache.getState().patchField(sheetId, target.id, spendPatch(target, plan.spend.kind)) : null;
      if (!next) return;
      try {
        await updateSheet(token, sheetId, { sections: next.sections });
      } catch (err) {
        toast.error(errorMessage(err, 'A rolagem foi feita, mas não foi possível atualizar a ficha.'));
      }
    },
    [campaignId, token],
  );
}
