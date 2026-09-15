import { useEffect, useState } from 'react';
import { MapTrifold, Plus, SignIn } from '@phosphor-icons/react';
import { listCampaigns } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { Campaign } from '../types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { CampaignCard } from './campaigns/CampaignCard';
import { CreateCampaignDialog } from './campaigns/CreateCampaignDialog';
import { JoinCampaignDialog } from './campaigns/JoinCampaignDialog';

export function CampanhasPanel({ onEnter, onManage }: { onEnter: (c: Campaign) => void; onManage: (c: Campaign) => void }) {
  const token = useAuthStore((s) => s.token)!;
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  async function refresh() {
    try {
      setCampaigns((await listCampaigns(token)).campaigns);
    } catch (err) {
      setCampaigns([]);
      toast.error(errorMessage(err, 'Não foi possível carregar as campanhas.'));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        title="Campanhas"
        description="Suas mesas, como mestre e como jogador."
        actions={
          <>
            <Button variant="outline" onClick={() => setJoinOpen(true)}>
              <SignIn size={16} />
              Entrar com código
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={16} />
              Nova campanha
            </Button>
          </>
        }
      />

      {campaigns === null ? (
        <p className="text-sm text-muted-foreground">Carregando campanhas…</p>
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={MapTrifold}
          title="Nenhuma campanha ainda"
          description="Crie uma mesa ou entre com o código que o mestre passou."
          actionLabel="Nova campanha"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {campaigns.map((c) => (
            <CampaignCard key={c.id} campaign={c} onEnter={onEnter} onManage={onManage} />
          ))}
        </div>
      )}

      <CreateCampaignDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={refresh} />
      <JoinCampaignDialog open={joinOpen} onOpenChange={setJoinOpen} onJoined={refresh} />
    </div>
  );
}
