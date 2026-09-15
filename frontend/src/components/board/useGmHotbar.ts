import { useEffect } from 'react';
import { getGmHotbar, saveGmHotbar } from '../../api/client';
import { readHotbar, type Hotbar } from '../../hotbar/model';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';

/** Liga a barra de ações às páginas próprias do mestre nesta campanha. */
export function useGmHotbar(campaignId: string, enabled: boolean) {
  const token = useAuthStore((s) => s.token)!;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    getGmHotbar(token, campaignId)
      .then(({ hotbar }) => {
        if (cancelled) return;
        const persist = async (next: Hotbar) => {
          try {
            await saveGmHotbar(token, campaignId, next);
          } catch (err) {
            toast.error(errorMessage(err, 'Não foi possível salvar a barra do mestre.'));
          }
        };
        useHotbarStore.getState().bind(null, readHotbar(hotbar ? { hotbar } : undefined), persist);
      })
      .catch((err) => toast.error(errorMessage(err, 'Não foi possível carregar a barra do mestre.')));

    return () => {
      cancelled = true;
      useHotbarStore.getState().flush();
    };
  }, [enabled, token, campaignId]);
}
