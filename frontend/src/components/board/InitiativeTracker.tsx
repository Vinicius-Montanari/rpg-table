import { useState } from 'react';
import { DotsThree, FlagBanner, SkipForward } from '@phosphor-icons/react';
import { isMyTurn, turnsUntilMine } from '../../board/combat';
import { emitCombatEnd, emitCombatNext, emitCombatSetScore, type Ack } from '../../realtime/socket';
import { useBoardStore } from '../../store/useBoardStore';
import type { Campaign, CombatEntry } from '../../types';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/sonner';
import { askConfirm, askText } from '@/lib/dialogs';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { HudPanel } from './Hud';
import { StartCombatDialog } from './StartCombatDialog';

async function report(result: Promise<Ack>, fallback: string) {
  const r = await result;
  if (!r.ok) toast.error(r.error ?? fallback);
}

export function InitiativeTracker({ campaign, userId }: { campaign: Campaign; userId: string }) {
  const combat = useBoardStore((s) => s.combat);
  const tokens = useBoardStore((s) => s.tokens);
  const [startOpen, setStartOpen] = useState(false);
  const isGm = campaign.role === 'GM';
  const tokenById = (id: string) => tokens.find((t) => t.id === id);

  async function editScore(entry: CombatEntry) {
    const name = tokenById(entry.tokenId)?.name ?? 'token';
    const text = await askText({ title: `Iniciativa de ${name}`, label: 'Valor', initialValue: String(entry.score), confirmLabel: 'Salvar' });
    if (text === null) return;
    const score = Number(text);
    if (!Number.isInteger(score)) {
      toast.error('A iniciativa precisa ser um número inteiro.');
      return;
    }
    await report(emitCombatSetScore(campaign.id, entry.tokenId, score), 'Não foi possível mudar a iniciativa.');
  }

  async function endCombat() {
    const ok = await askConfirm({ title: 'Encerrar o combate?', description: 'A ordem de iniciativa é apagada.', confirmLabel: 'Encerrar', destructive: true });
    if (ok) await report(emitCombatEnd(campaign.id), 'Não foi possível encerrar o combate.');
  }

  if (!combat?.active) {
    if (!isGm) return null;
    return (
      <>
        <HudPanel className="absolute top-4 left-1/2 z-10 flex h-[52px] -translate-x-1/2 items-center px-1.5">
          <Button variant="ghost" size="sm" onClick={() => setStartOpen(true)}>
            <FlagBanner size={16} />
            Iniciar combate
          </Button>
        </HudPanel>
        <StartCombatDialog campaign={campaign} open={startOpen} onOpenChange={setStartOpen} />
      </>
    );
  }

  const mine = isMyTurn(combat, tokens, userId);
  const until = turnsUntilMine(combat, tokens, userId);

  return (
    <HudPanel className="absolute top-4 left-1/2 z-10 flex h-[68px] max-w-[560px] -translate-x-1/2 items-center gap-2.5 px-3">
      <div className="shrink-0 text-[11px] leading-tight text-muted-foreground">
        Rodada
        <span className="font-num block text-[13px] font-semibold text-foreground">{combat.round}</span>
      </div>
      <div className="h-8 w-px bg-border" />
      <ol className="flex min-w-0 gap-1.5 overflow-x-auto" aria-label="Ordem de iniciativa">
        {combat.order.map((entry) => {
          const token = tokenById(entry.tokenId);
          const active = entry.tokenId === combat.activeTokenId;
          const face = (
            <span
              className={cn(
                'relative flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary',
                active && 'shadow-[0_0_14px_hsl(var(--ring)/0.6)] ring-2 ring-primary',
                token?.hidden && 'opacity-50 outline-1 outline-offset-1 outline-foreground/40 outline-dashed',
              )}
            >
              {initials(token?.name ?? '?')}
              <span className="font-num absolute -right-1 -bottom-1 rounded-md border border-border bg-popover px-1 text-[9px] leading-[14px] text-secondary-foreground">{entry.score}</span>
            </span>
          );
          const label = token?.ownerId === userId && !isGm ? 'Você' : (token?.name ?? '?');
          return (
            <li key={entry.tokenId} className="flex w-11 shrink-0 flex-col items-center gap-0.5" aria-current={active ? 'true' : undefined}>
              {isGm ? (
                <button type="button" onClick={() => void editScore(entry)} aria-label={`Iniciativa de ${token?.name ?? 'token'}: ${entry.score}. Mudar`}>
                  {face}
                </button>
              ) : (
                face
              )}
              <span className={cn('max-w-11 truncate text-[10px]', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>{label}</span>
            </li>
          );
        })}
      </ol>
      <div className="h-8 w-px bg-border" />
      {isGm ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button size="sm" onClick={() => void report(emitCombatNext(campaign.id), 'Não foi possível passar o turno.')}>
            <SkipForward size={16} />
            Próximo turno
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Mais ações do combate">
                <DotsThree size={18} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onSelect={() => void endCombat()}>
                Encerrar combate
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : mine ? (
        <Button size="sm" onClick={() => void report(emitCombatNext(campaign.id), 'Não foi possível encerrar o turno.')}>
          Encerrar meu turno
        </Button>
      ) : (
        <span className="max-w-[96px] shrink-0 text-[11px] leading-tight text-muted-foreground">
          {until === null ? 'Aguardando a vez' : `Sua vez em ${until} ${until === 1 ? 'turno' : 'turnos'}`}
        </span>
      )}
    </HudPanel>
  );
}
