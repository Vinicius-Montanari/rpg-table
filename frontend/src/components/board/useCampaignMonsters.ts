import { useCallback, useEffect, useState } from 'react';
import { listMonsters } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { Monster } from '../../types';

export function useCampaignMonsters(campaignId: string) {
  const token = useAuthStore((s) => s.token)!;
  const [monsters, setMonsters] = useState<Monster[]>([]);

  const reload = useCallback(async () => {
    try {
      setMonsters((await listMonsters(token, campaignId)).monsters);
    } catch {
      /* sem bestiário, a barra do monstro fica vazia */
    }
  }, [token, campaignId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { monsters, reload };
}
