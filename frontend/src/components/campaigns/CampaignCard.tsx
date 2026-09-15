import { Skull } from '@phosphor-icons/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Campaign } from '../../types';
import { CopyCode } from './CopyCode';

export function CampaignCard({ campaign, onEnter, onManage }: { campaign: Campaign; onEnter: (c: Campaign) => void; onManage: (c: Campaign) => void }) {
  const isGm = campaign.role === 'GM';
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold">{campaign.name}</h2>
          <p className="text-xs text-muted-foreground">{campaign.system === 'dnd5e' ? 'D&D 5e' : 'Sistema próprio'}</p>
        </div>
        <Badge variant={isGm ? 'default' : 'neutral'}>{isGm ? 'Mestre' : 'Jogador'}</Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CopyCode code={campaign.invite_code} />
        <div className="flex gap-2">
          {isGm && (
            <Button variant="ghost" size="sm" onClick={() => onManage(campaign)}>
              <Skull size={16} />
              Bestiário
            </Button>
          )}
          <Button size="sm" onClick={() => onEnter(campaign)}>
            Entrar na mesa
          </Button>
        </div>
      </div>
    </div>
  );
}
