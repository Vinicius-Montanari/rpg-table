import { useBoardStore } from '../../store/useBoardStore';
import { useMesaStore } from '../../store/useMesaStore';
import { usePresenceStore } from '../../store/usePresenceStore';
import type { PartyMember } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { toast } from '@/components/ui/sonner';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { HudPanel } from './Hud';

export function hpTone(percent: number) {
  return percent > 50 ? 'bg-success' : percent > 25 ? 'bg-warning' : 'bg-destructive';
}

export function PartyPanel({ party, isGm, userId }: { party: PartyMember[]; isGm: boolean; userId: string }) {
  const tokens = useBoardStore((s) => s.tokens);
  const onlineCount = usePresenceStore((s) => s.online.length);
  const ordered = [...party].sort((a, b) => Number(b.ownerId === userId) - Number(a.ownerId === userId));

  function focus(member: PartyMember) {
    const token = tokens.find((t) => t.characterSheetId === member.sheetId);
    if (!token) {
      toast(`${member.name} ainda não tem token no mapa.`);
      return;
    }
    useMesaStore.getState().requestFocus(token.x, token.y);
  }

  return (
    <HudPanel className="pointer-events-auto flex max-h-[45%] min-h-0 flex-col p-2">
      <div className="flex items-center justify-between px-2 pt-0.5 pb-1.5 text-[11px] font-medium text-muted-foreground">
        <span>Grupo</span>
        <span className="font-num">{onlineCount} online</span>
      </div>
      <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
        {ordered.length === 0 && <p className="px-2 py-3 text-xs text-muted-foreground">Nenhum personagem nesta mesa ainda.</p>}
        {ordered.map((m) => {
          const mine = m.ownerId === userId;
          const showNumber = m.hp != null; // o servidor já aplicou a visibilidade de PV
          return (
            <button
              key={m.sheetId}
              type="button"
              onClick={() => focus(m)}
              className={cn('flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-foreground/[0.05]', mine && !isGm && 'bg-foreground/[0.035]')}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">{initials(m.name)}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[12.5px] font-medium">
                    {m.name}
                    {mine && !isGm ? ' (você)' : ''}
                  </span>
                  {showNumber && (
                    <span className="font-num shrink-0 text-[11px] text-muted-foreground">
                      {m.hp!.current}/{m.hp!.max}
                      {isGm && m.ac != null ? ` · CA ${m.ac}` : ''}
                    </span>
                  )}
                </span>
                {m.summary && <span className="block truncate text-[10.5px] text-muted-foreground">{m.summary}</span>}
                {m.hpPercent != null && (
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-foreground/10">
                    <span className={cn('block h-full rounded-full transition-[width]', hpTone(m.hpPercent))} style={{ width: `${m.hpPercent}%` }} />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </HudPanel>
  );
}
