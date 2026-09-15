import { Gear, SignOut } from '@phosphor-icons/react';
import { usePresenceStore } from '../../store/usePresenceStore';
import type { Campaign } from '../../types';
import { CopyCode } from '../campaigns/CopyCode';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { initials } from '@/lib/initials';
import { HudIconButton, HudPanel } from './Hud';

const MAX_AVATARS = 5;

export function PresencePill({ campaign, onLeave, onOpenSettings }: { campaign: Campaign; onLeave: () => void; onOpenSettings?: () => void }) {
  const online = usePresenceStore((s) => s.online);
  return (
    <HudPanel className="absolute top-4 right-4 z-10 flex h-[52px] items-center gap-2 pr-1.5 pl-3">
      <div className="flex -space-x-2 pr-1">
        {online.slice(0, MAX_AVATARS).map((u) => (
          <Tooltip key={u.userId}>
            <TooltipTrigger asChild>
              <Avatar className="h-7 w-7 border-2 border-background">
                <AvatarFallback className="bg-primary/15 text-[10px] font-semibold text-primary">{initials(u.username)}</AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent side="bottom">{u.username}</TooltipContent>
          </Tooltip>
        ))}
        {online.length > MAX_AVATARS && <span className="font-num flex h-7 items-center pl-3 text-[11px] text-muted-foreground">+{online.length - MAX_AVATARS}</span>}
      </div>
      <CopyCode code={campaign.invite_code} />
      {onOpenSettings && (
        <HudIconButton label="Configurar mesa" side="bottom" onClick={onOpenSettings}>
          <Gear size={18} />
        </HudIconButton>
      )}
      <HudIconButton label="Sair da mesa" side="bottom" onClick={onLeave}>
        <SignOut size={18} />
      </HudIconButton>
    </HudPanel>
  );
}
