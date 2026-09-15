import { ArrowLeft } from '@phosphor-icons/react';
import type { Campaign } from '../../types';
import { Badge } from '@/components/ui/badge';
import { HudIconButton, HudPanel } from './Hud';

export function SessionPill({ campaign, onLeave }: { campaign: Campaign; onLeave: () => void }) {
  const isGm = campaign.role === 'GM';
  return (
    <HudPanel className="absolute top-4 left-4 z-10 flex h-[52px] items-center gap-2.5 pr-3.5 pl-1.5">
      <HudIconButton label="Voltar às campanhas" side="bottom" onClick={onLeave}>
        <ArrowLeft size={18} />
      </HudIconButton>
      <div className="min-w-0">
        <h1 className="font-display max-w-[260px] truncate text-sm font-semibold">{campaign.name}</h1>
        <p className="text-[11px] leading-tight text-muted-foreground">{campaign.system === 'dnd5e' ? 'D&D 5e' : 'Sistema próprio'}</p>
      </div>
      <Badge variant={isGm ? 'default' : 'neutral'}>{isGm ? 'Mestre' : 'Jogador'}</Badge>
    </HudPanel>
  );
}
