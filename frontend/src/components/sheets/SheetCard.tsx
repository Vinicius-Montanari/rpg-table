import { DotsThree, Trash } from '@phosphor-icons/react';
import type { CharacterSheet } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { initials } from '@/lib/initials';
import { sheetSystemLabel } from '@/lib/sheetLabels';

export function SheetCard({ sheet, onOpen, onDelete }: { sheet: CharacterSheet; onOpen: () => void; onDelete: () => void }) {
  const hp = sheet.derivedStats?.hp;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4">
      <Avatar className="h-11 w-11">
        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initials(sheet.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-semibold">{sheet.name}</h2>
        <p className="truncate text-xs text-muted-foreground">
          {sheetSystemLabel(sheet)} · {sheet.campaignId ? 'Em campanha' : 'Biblioteca pessoal'}
          {hp && hp.max > 0 && (
            <>
              {' · '}
              <span className="font-num">
                PV {hp.current}/{hp.max}
              </span>
            </>
          )}
        </p>
      </div>
      <Button size="sm" variant="outline" onClick={onOpen}>
        Abrir
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Mais ações de ${sheet.name}`}>
            <DotsThree size={18} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="cursor-pointer gap-2 text-destructive focus:text-destructive" onClick={onDelete}>
            <Trash size={16} />
            Excluir ficha
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
