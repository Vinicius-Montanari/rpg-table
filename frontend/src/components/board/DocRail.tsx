import type { ReactNode } from 'react';
import { ChatCircleDots, Notebook, Scroll, Skull, Users } from '@phosphor-icons/react';
import { useMesaStore } from '../../store/useMesaStore';
import type { Campaign, PartyMember } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { HudPanel } from './Hud';

function RailButton({ label, active, disabled, badge, hint, onClick, children }: { label: string; active: boolean; disabled?: boolean; badge?: number; hint?: string; onClick: () => void; children: ReactNode }) {
  const button = (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative flex min-h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50',
        active && 'bg-primary/15 text-foreground',
      )}
    >
      {children}
      <span>{label}</span>
      {badge ? (
        <span className="font-num absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9.5px] font-semibold text-destructive-foreground">
          {badge}
        </span>
      ) : null}
    </button>
  );
  if (!hint) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>{button}</span>
      </TooltipTrigger>
      <TooltipContent side="left">{hint}</TooltipContent>
    </Tooltip>
  );
}

export function DocRail({ campaign, ownSheet }: { campaign: Campaign; ownSheet: PartyMember | undefined }) {
  const drawer = useMesaStore((s) => s.drawer);
  const sheetId = useMesaStore((s) => s.sheetId);
  const unread = useMesaStore((s) => s.unread);
  const { openDrawer, toggleDrawer, closeDrawer } = useMesaStore.getState();
  const isGm = campaign.role === 'GM';

  return (
    <HudPanel className="absolute top-1/2 right-4 z-10 flex w-[60px] -translate-y-1/2 flex-col items-center gap-1 p-1.5">
      {isGm ? (
        <>
          <RailButton label="Fichas" active={drawer === 'sheets' || drawer === 'sheet'} onClick={() => toggleDrawer('sheets')}>
            <Users size={22} />
          </RailButton>
          <RailButton label="Chat" active={drawer === 'chat'} badge={unread} onClick={() => toggleDrawer('chat')}>
            <ChatCircleDots size={22} />
          </RailButton>
          <RailButton label="Bestiário" active={drawer === 'bestiary'} onClick={() => toggleDrawer('bestiary')}>
            <Skull size={22} />
          </RailButton>
          <RailButton label="Notas" active={drawer === 'notes'} onClick={() => toggleDrawer('notes')}>
            <Notebook size={22} />
          </RailButton>
        </>
      ) : (
        <>
          <RailButton
            label="Ficha"
            active={drawer === 'sheet' && sheetId === ownSheet?.sheetId}
            disabled={!ownSheet}
            hint={ownSheet ? undefined : 'Você ainda não tem ficha nesta mesa'}
            onClick={() => {
              if (!ownSheet) return;
              if (drawer === 'sheet') closeDrawer();
              else openDrawer('sheet', ownSheet.sheetId);
            }}
          >
            {ownSheet ? (
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary/15 text-[11px] font-semibold text-primary">{initials(ownSheet.name)}</AvatarFallback>
              </Avatar>
            ) : (
              <Scroll size={22} />
            )}
          </RailButton>
          <RailButton label="Chat" active={drawer === 'chat'} badge={unread} onClick={() => toggleDrawer('chat')}>
            <ChatCircleDots size={22} />
          </RailButton>
        </>
      )}
    </HudPanel>
  );
}
