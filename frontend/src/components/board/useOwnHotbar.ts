import { useEffect } from 'react';
import { getSheet, updateSheet } from '../../api/client';
import { emptyHotbar, pruneMissing, readHotbar, type Hotbar } from '../../hotbar/model';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useSheetCache } from '../../store/useSheetCache';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';

/** Liga a barra de ações à ficha do jogador nesta mesa (customData.hotbar). */
export function useOwnHotbar(sheetId: string | null | undefined) {
  const token = useAuthStore((s) => s.token)!;

  useEffect(() => {
    if (sheetId === null) return; // mestre: a barra é ligada por useGmHotbar
    if (!sheetId) {
      useHotbarStore.getState().bind(null, emptyHotbar(), null);
      return;
    }
    let cancelled = false;

    getSheet(token, sheetId)
      .then(({ sheet }) => {
        if (cancelled) return;
        useSheetCache.getState().put(sheet);
        const fieldIds = new Set(sheet.sections.flatMap((s) => s.fields.map((f) => f.id)));
        const persist = async (hotbar: Hotbar) => {
          const cached = useSheetCache.getState().sheets[sheetId];
          try {
            await updateSheet(token, sheetId, { customData: { ...(cached?.customData ?? {}), hotbar } });
            if (cached) useSheetCache.getState().put({ ...cached, customData: { ...cached.customData, hotbar } });
          } catch (err) {
            toast.error(errorMessage(err, 'Não foi possível salvar a barra.'));
          }
        };
        useHotbarStore.getState().bind(sheetId, pruneMissing(readHotbar(sheet.customData), fieldIds), persist);
      })
      .catch((err) => toast.error(errorMessage(err, 'Não foi possível carregar a barra de ações.')));

    return () => {
      cancelled = true;
      useHotbarStore.getState().flush();
    };
  }, [token, sheetId]);
}
