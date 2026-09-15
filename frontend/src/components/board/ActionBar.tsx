import { useCallback, useEffect, useState } from 'react';
import { Check, PencilSimple, Plus } from '@phosphor-icons/react';
import { findFieldById, planFieldAction } from '../../hotbar/actions';
import { addPage, MAX_PAGES, moveSlot, removePage, renamePage, setActivePage, setSlot, type Hotbar, type HotbarSlot } from '../../hotbar/model';
import { canEditHotbar } from '../../hotbar/turnLock';
import { useHotbarKeys } from '../../hotbar/useHotbarKeys';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { useTurnContext } from '../../hotbar/useTurnContext';
import { useMesaStore } from '../../store/useMesaStore';
import { useSheetCache } from '../../store/useSheetCache';
import type { Campaign, PartyMember, SheetField } from '../../types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { askConfirm, askText } from '@/lib/dialogs';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { DiceTray } from './DiceTray';
import { HotbarSlotButton } from './HotbarSlotButton';
import { HudPanel } from './Hud';
import { MacroDialog } from './MacroDialog';
import { hpTone } from './PartyPanel';
import { useActionRunner } from './useActionRunner';

const update = (fn: (hb: Hotbar) => Hotbar) => useHotbarStore.getState().update(fn);

function PortraitButton({ member }: { member: PartyMember }) {
  return (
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
        <span className="block max-w-[150px] truncate text-[13px] font-semibold">{member.name}</span>
        <span className="font-num flex gap-3 text-[11px] text-muted-foreground">
          {member.hp && (
            <span>
              PV {member.hp.current}/{member.hp.max}
            </span>
          )}
          {member.ac != null && <span>CA {member.ac}</span>}
        </span>
        {member.hpPercent != null && (
          <span className="mt-1 block h-1 w-32 overflow-hidden rounded-full bg-foreground/10">
            <span className={cn('block h-full rounded-full transition-[width]', hpTone(member.hpPercent))} style={{ width: `${member.hpPercent}%` }} />
          </span>
        )}
      </span>
    </button>
  );
}

function SlotPips({ field }: { field: SheetField }) {
  const value = Number(field.value ?? 0);
  const max = field.max ?? 0;
  return (
    <span className="flex items-center gap-1" aria-label={`${value} de ${max} espaços de ${field.spellSlotLevel}º nível`}>
      <span className="font-num">{field.spellSlotLevel}º</span>
      <span className="flex gap-0.5">
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={cn('h-2 w-2 rounded-full border border-primary/60', i < value && 'bg-primary')} />
        ))}
      </span>
    </span>
  );
}

export function PageTabs({ hotbar, editing, canEdit, selected = true, onPick }: { hotbar: Hotbar; editing: boolean; canEdit: boolean; selected?: boolean; onPick?: () => void }) {
  async function rename(index: number) {
    const name = await askText({ title: 'Renomear página', label: 'Nome', initialValue: hotbar.pages[index].name, confirmLabel: 'Renomear' });
    if (name) update((hb) => renamePage(hb, index, name));
  }

  async function remove(index: number) {
    const ok = await askConfirm({
      title: `Apagar ${hotbar.pages[index].name}?`,
      description: 'As ações desta página saem da barra. A ficha não muda.',
      confirmLabel: 'Apagar página',
      destructive: true,
    });
    if (ok) update((hb) => removePage(hb, index));
  }

  return (
    <div className="flex items-center gap-0.5" role="tablist" aria-label="Páginas da barra">
      {hotbar.pages.map((page, i) => {
        const active = selected && i === hotbar.activePage;
        const tab = (
          <button
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              onPick?.();
              update((hb) => setActivePage(hb, i));
            }}
            className={cn('font-num flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-[11px]', active ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {i + 1}
          </button>
        );
        if (editing && canEdit && active) {
          return (
            <DropdownMenu key={page.id}>
              <DropdownMenuTrigger asChild>{tab}</DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{page.name}</DropdownMenuLabel>
                <DropdownMenuItem className="cursor-pointer" onSelect={() => void rename(i)}>
                  Renomear
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" disabled={hotbar.pages.length <= 1} onSelect={() => void remove(i)}>
                  Apagar página
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        }
        return (
          <Tooltip key={page.id}>
            <TooltipTrigger asChild>{tab}</TooltipTrigger>
            <TooltipContent side="top">
              {page.name} · Shift+{i + 1}
            </TooltipContent>
          </Tooltip>
        );
      })}
      {editing && canEdit && hotbar.pages.length < MAX_PAGES && (
        <button type="button" aria-label="Nova página" onClick={() => update((hb) => addPage(hb))} className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
          <Plus size={12} />
        </button>
      )}
    </div>
  );
}

export function ActionBar({ campaign, member }: { campaign: Campaign; member: PartyMember }) {
  const hotbar = useHotbarStore((s) => s.hotbar);
  const editing = useHotbarStore((s) => s.editing);
  const sheetId = useHotbarStore((s) => s.sheetId);
  const mode = useHotbarStore((s) => s.mode);
  const secret = useHotbarStore((s) => s.secret);
  const sheet = useSheetCache((s) => (sheetId ? s.sheets[sheetId] : undefined));
  const run = useActionRunner(campaign.id);
  const canEdit = canEditHotbar(useTurnContext(campaign));
  const [macroIndex, setMacroIndex] = useState<number | null>(null);
  const page = hotbar.pages[hotbar.activePage];

  useEffect(() => {
    if (!canEdit && editing) useHotbarStore.getState().setEditing(false);
  }, [canEdit, editing]);

  const useSlot = useCallback(
    (index: number) => {
      const { hotbar: hb } = useHotbarStore.getState();
      const slot = hb.pages[hb.activePage].slots[index];
      if (slot) void run(slot);
    },
    [run],
  );
  const goToPage = useCallback((index: number) => update((hb) => setActivePage(hb, index)), []);
  useHotbarKeys(useSlot, goToPage);

  const fieldOf = (slot: HotbarSlot | null) => (slot?.type === 'field' && sheet ? findFieldById(sheet.sections, slot.fieldId) : undefined);
  const pools = sheet ? sheet.sections.flatMap((s) => s.fields).filter((f) => f.type === 'resource' && f.spellSlotLevel && (f.max ?? 0) > 0) : [];

  function onEmpty(index: number) {
    if (!canEdit) {
      toast('A barra só pode ser editada no seu turno.');
      return;
    }
    if (editing) {
      setMacroIndex(index);
      return;
    }
    useHotbarStore.getState().setEditing(true);
    useMesaStore.getState().openDrawer('sheet', member.sheetId);
  }

  return (
    <HudPanel className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-stretch gap-3 p-2.5">
      <PortraitButton member={member} />
      <div className="w-px bg-border" />

      <div className="flex flex-col gap-1.5">
        <div className="flex h-5 items-center gap-3 text-[11px] text-muted-foreground">
          <PageTabs hotbar={hotbar} editing={editing} canEdit={canEdit} />
          {pools.map((pool) => (
            <SlotPips key={pool.id} field={pool} />
          ))}
          {mode !== 'norm' && <span className="text-primary">{mode === 'adv' ? 'Vantagem ligada' : 'Desvantagem ligada'}</span>}
          {secret && <span className="text-primary">Só o mestre vê</span>}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="ml-auto">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => useHotbarStore.getState().setEditing(!editing)}
                  className={cn('flex items-center gap-1 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-50', editing ? 'text-primary' : 'hover:text-foreground')}
                >
                  {editing ? <Check size={12} /> : <PencilSimple size={12} />}
                  {editing ? 'Pronto' : 'Editar barra'}
                </button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-64">
              {!canEdit ? 'Disponível no seu turno' : editing ? 'Arraste ações da ficha para um espaço, ou clique num espaço vazio para criar uma rolagem livre.' : 'Organizar a barra e as páginas'}
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex gap-1.5">
          {page.slots.map((slot, i) => {
            const field = fieldOf(slot);
            const unavailable = !!field && !!sheet && !planFieldAction(field, { sections: sheet.sections, mode, secret }).ok;
            return (
              <HotbarSlotButton
                key={i}
                index={i}
                slot={slot}
                field={field}
                editing={editing}
                canEdit={canEdit}
                unavailable={unavailable}
                onUse={() => slot && void run(slot)}
                onRemove={() => update((hb) => setSlot(hb, hb.activePage, i, null))}
                onEmpty={() => onEmpty(i)}
                onDropField={(fieldId) => update((hb) => setSlot(hb, hb.activePage, i, { type: 'field', fieldId }))}
                onDropSlot={(from) => update((hb) => moveSlot(hb, hb.activePage, from, i))}
              />
            );
          })}
        </div>
      </div>

      <div className="w-px bg-border" />
      <DiceTray campaignId={campaign.id} />

      <MacroDialog
        open={macroIndex !== null}
        onOpenChange={(open) => !open && setMacroIndex(null)}
        onSave={(slot) => {
          if (macroIndex !== null) update((hb) => setSlot(hb, hb.activePage, macroIndex, slot));
          setMacroIndex(null);
        }}
      />
    </HudPanel>
  );
}
