import { useMesaStore } from '../../store/useMesaStore';
import type { PartyMember } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { HudPanel } from './Hud';
import { hpTone } from './PartyPanel';

/** Base da mesa do jogador. Na etapa 3 recebe a barra de ações. */
export function ActionDock({ member }: { member: PartyMember | undefined }) {
  if (!member) return null;
  return (
    <HudPanel className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 p-2">
      <button
        type="button"
        onClick={() => useMesaStore.getState().openDrawer('sheet', member.sheetId)}
        aria-label={`Abrir a ficha de ${member.name}`}
        className="flex items-center gap-3 rounded-xl p-1.5 pr-3 text-left transition-colors hover:bg-foreground/[0.05]"
      >
        <Avatar className="h-11 w-11 border-2 border-foreground/10">
          <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initials(member.name)}</AvatarFallback>
        </Avatar>
        <span className="min-w-0">
          <span className="block max-w-[200px] truncate text-[13px] font-semibold">{member.name}</span>
          <span className="font-num flex gap-3 text-[11px] text-muted-foreground">
            {member.hp && (
              <span>
                PV {member.hp.current}/{member.hp.max}
              </span>
            )}
            {member.ac != null && <span>CA {member.ac}</span>}
          </span>
          {member.hpPercent != null && (
            <span className="mt-1 block h-1 w-40 overflow-hidden rounded-full bg-foreground/10">
              <span className={cn('block h-full rounded-full transition-[width]', hpTone(member.hpPercent))} style={{ width: `${member.hpPercent}%` }} />
            </span>
          )}
        </span>
      </button>
    </HudPanel>
  );
}
