import { useEffect, useState } from 'react';
import { Plus, Skull } from '@phosphor-icons/react';
import { listMonsters } from '../../api/client';
import { emitAddToken } from '../../realtime/socket';
import { useAuthStore } from '../../store/useAuthStore';
import { useMesaStore } from '../../store/useMesaStore';
import type { Campaign, Monster } from '../../types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { Drawer } from './Drawer';

export function BestiaryDrawer({ campaign, userId }: { campaign: Campaign; userId: string }) {
  const token = useAuthStore((s) => s.token)!;
  const [monsters, setMonsters] = useState<Monster[] | null>(null);

  useEffect(() => {
    listMonsters(token, campaign.id)
      .then((r) => setMonsters(r.monsters))
      .catch((err) => {
        setMonsters([]);
        toast.error(errorMessage(err, 'Não foi possível carregar o bestiário.'));
      });
  }, [token, campaign.id]);

  function place(m: Monster) {
    const { x, y } = useMesaStore.getState().viewCenter;
    emitAddToken(campaign.id, { name: m.name, imageUrl: m.imageUrl ?? '', x, y, ownerId: userId, size: m.kind === 'boss' ? 2 : 1, monsterId: m._id });
    toast.success(`${m.name} no mapa`);
  }

  return (
    <Drawer title="Bestiário" description="Criaturas desta campanha">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {monsters === null && <p className="px-2 py-3 text-xs text-muted-foreground">Carregando bestiário…</p>}
        {monsters?.length === 0 && <p className="px-2 py-3 text-xs text-muted-foreground">Nenhuma criatura. Crie no Bestiário, pelo painel de campanhas.</p>}
        {monsters?.map((m) => (
          <div key={m._id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-foreground/[0.03]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
              {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <Skull size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-[13px] font-medium">
                {m.name}
                {m.kind === 'boss' && <Badge variant="default">Boss</Badge>}
              </p>
              <p className="font-num text-[11px] text-muted-foreground">{m.attacks.length} ataques</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => place(m)}>
              <Plus size={16} />
              No mapa
            </Button>
          </div>
        ))}
      </div>
    </Drawer>
  );
}
