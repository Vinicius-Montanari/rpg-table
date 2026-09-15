import { useEffect, useState } from 'react';
import { Sparkle } from '@phosphor-icons/react';
import { listCampaignSheets } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useMesaStore } from '../../store/useMesaStore';
import type { Campaign, CharacterSheet } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { initials } from '@/lib/initials';
import { CharacterWizardModal } from '../CharacterWizardModal';
import { Drawer } from './Drawer';

export function SheetsDrawer({ campaign }: { campaign: Campaign }) {
  const token = useAuthStore((s) => s.token)!;
  const [sheets, setSheets] = useState<CharacterSheet[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    listCampaignSheets(token, campaign.id)
      .then((r) => setSheets(r.sheets))
      .catch((err) => {
        setSheets([]);
        toast.error(errorMessage(err, 'Não foi possível carregar as fichas.'));
      });
  }, [token, campaign.id]);

  return (
    <Drawer
      title="Fichas"
      description="Personagens desta mesa"
      actions={
        <Button size="sm" variant="outline" onClick={() => setWizardOpen(true)}>
          <Sparkle size={16} />
          Assistente
        </Button>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {sheets === null && <p className="px-2 py-3 text-xs text-muted-foreground">Carregando fichas…</p>}
        {sheets?.length === 0 && <p className="px-2 py-3 text-xs text-muted-foreground">Nenhuma ficha nesta mesa ainda.</p>}
        {sheets?.map((s) => (
          <div key={s._id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-foreground/[0.03]">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials(s.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{s.name}</p>
              <p className="font-num text-[11px] text-muted-foreground">
                PV {s.derivedStats.hp.current}/{s.derivedStats.hp.max}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => useMesaStore.getState().openDrawer('sheet', s._id)}>
              Abrir
            </Button>
          </div>
        ))}
      </div>
      {wizardOpen && (
        <CharacterWizardModal
          campaignId={campaign.id}
          onClose={() => setWizardOpen(false)}
          onCreated={(sheetId) => useMesaStore.getState().openDrawer('sheet', sheetId)}
        />
      )}
    </Drawer>
  );
}
