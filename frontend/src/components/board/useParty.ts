import { useCallback, useEffect, useMemo, useState } from 'react';
import { listParty } from '../../api/client';
import { withLiveHp } from '../../board/party';
import { useAuthStore } from '../../store/useAuthStore';
import { useBoardStore } from '../../store/useBoardStore';
import type { PartyMember } from '../../types';

/** Resumo do grupo, recarregado quando tokens entram ou saem, com PV ao vivo do socket. */
export function useParty(campaignId: string) {
  const token = useAuthStore((s) => s.token)!;
  const tokenCount = useBoardStore((s) => s.tokens.length);
  const hpBars = useBoardStore((s) => s.hpBars);
  const partyVersion = useBoardStore((s) => s.partyVersion);
  const [party, setParty] = useState<PartyMember[]>([]);

  const reload = useCallback(async () => {
    try {
      setParty((await listParty(token, campaignId)).party);
    } catch {
      /* mantém a última lista; o painel não é crítico */
    }
  }, [token, campaignId]);

  useEffect(() => {
    void reload();
  }, [reload, tokenCount, partyVersion]);

  const live = useMemo(() => withLiveHp(party, hpBars), [party, hpBars]);
  return { party: live, reload };
}
