import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Crown, EyeSlash, FlagBanner, FlagCheckered, Ghost, MagicWand, PencilSimple, SkipForward, Skull, Sword, UsersThree, X, type Icon } from '@phosphor-icons/react';
import { listCampaignSheets } from '../../api/client';
import { groupCheckCommands, monsterActions, monsterStat } from '../../board/monsterActions';
import { keyForIndex, moveSlot, setActivePage, setSlot, type Hotbar } from '../../hotbar/model';
import { useHotbarKeys } from '../../hotbar/useHotbarKeys';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { emitCombatEnd, emitCombatNext, emitSendMessage, emitSetTokenHidden, type Ack } from '../../realtime/socket';
import { useAuthStore } from '../../store/useAuthStore';
import { useBoardStore } from '../../store/useBoardStore';
import { useMesaStore } from '../../store/useMesaStore';
import type { Campaign } from '../../types';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { PageTabs } from './ActionBar';
import { DiceTray } from './DiceTray';
import { HotbarSlotButton } from './HotbarSlotButton';
import { HudIconButton, HudPanel } from './Hud';
import { MacroDialog } from './MacroDialog';
import { StartCombatDialog } from './StartCombatDialog';
import { sendPlan, useActionRunner } from './useActionRunner';
import { useCampaignMonsters } from './useCampaignMonsters';

interface GmAction {
  label: string;
  detail?: string;
  icon: Icon;
  disabled?: boolean;
  run: () => void;
}

const update = (fn: (hb: Hotbar) => Hotbar) => useHotbarStore.getState().update(fn);

async function report(result: Promise<Ack>, fallback: string) {
  const r = await result;
  if (!r.ok) toast.error(r.error ?? fallback);
}

function GmSlot({ index, label, detail, icon: IconCmp, disabled, onClick }: { index: number; label?: string; detail?: string; icon?: Icon; disabled?: boolean; onClick?: () => void }) {
  const key = keyForIndex(index);
  if (!label || !IconCmp) {
    return (
      <span className="flex h-[52px] w-[52px] items-center justify-center rounded-xl border border-dashed border-border/60">
        <span className="font-num text-[10px] text-muted-foreground/60">{key}</span>
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${label}, tecla ${key}`}
          disabled={disabled}
          onClick={onClick}
          className="relative flex h-[52px] w-[52px] items-center justify-center rounded-xl border border-border/70 bg-foreground/[0.04] transition-[transform,background-color] hover:bg-foreground/[0.08] active:scale-95 disabled:opacity-40"
        >
          <span className="font-num absolute top-0.5 left-1.5 text-[10px] font-medium text-muted-foreground">{key}</span>
          <IconCmp size={24} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-60">
        <p className="font-semibold">{label}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      </TooltipContent>
    </Tooltip>
  );
}

export function GmActionBar({ campaign }: { campaign: Campaign }) {
  const token = useAuthStore((s) => s.token)!;
  const tokens = useBoardStore((s) => s.tokens);
  const combat = useBoardStore((s) => s.combat);
  const selectedId = useMesaStore((s) => s.selectedTokenId);
  const hotbar = useHotbarStore((s) => s.hotbar);
  const editing = useHotbarStore((s) => s.editing);
  const mode = useHotbarStore((s) => s.mode);
  const secret = useHotbarStore((s) => s.secret);
  const run = useActionRunner(campaign.id);
  const { monsters, reload } = useCampaignMonsters(campaign.id);
  const [tab, setTab] = useState<'gm' | 'own'>('gm');
  const [startOpen, setStartOpen] = useState(false);
  const [macroIndex, setMacroIndex] = useState<number | null>(null);

  const selected = tokens.find((t) => t.id === selectedId);
  const monster = selected?.monsterId ? monsters.find((m) => m._id === selected.monsterId) : undefined;

  useEffect(() => {
    if (selectedId && !selected) useMesaStore.getState().selectToken(null);
  }, [selectedId, selected]);
  useEffect(() => {
    if (selected?.monsterId && !monster) void reload();
  }, [selected?.monsterId, monster, reload]);

  const hiddenTokens = tokens.filter((t) => t.hidden);

  async function groupCheck() {
    try {
      const { sheets } = await listCampaignSheets(token, campaign.id);
      if (sheets.length === 0) {
        toast('Nenhuma ficha nesta mesa para testar.');
        return;
      }
      for (const c of groupCheckCommands(sheets, 'Percepção')) emitSendMessage(campaign.id, c.content, c.label);
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível carregar as fichas.'));
    }
  }

  const gmActions: GmAction[] = [
    { label: 'Rolagem oculta', detail: '1d20 que só você vê', icon: EyeSlash, run: () => emitSendMessage(campaign.id, '/gmroll 1d20', 'Rolagem oculta') },
    combat?.active
      ? { label: 'Próximo turno', icon: SkipForward, run: () => void report(emitCombatNext(campaign.id), 'Não foi possível passar o turno.') }
      : { label: 'Iniciar combate', icon: FlagBanner, run: () => setStartOpen(true) },
    { label: 'Encerrar combate', icon: FlagCheckered, disabled: !combat?.active, run: () => void report(emitCombatEnd(campaign.id), 'Não foi possível encerrar o combate.') },
    { label: 'Teste em grupo: Percepção', detail: 'Em segredo, para cada ficha da mesa', icon: UsersThree, run: () => void groupCheck() },
    {
      label: 'Revelar ocultos',
      detail: hiddenTokens.length ? `${hiddenTokens.length} oculto(s) no mapa` : 'Nenhum token oculto',
      icon: Ghost,
      disabled: hiddenTokens.length === 0,
      run: () => {
        for (const t of hiddenTokens) void report(emitSetTokenHidden(campaign.id, t.id, false), `Não foi possível revelar ${t.name}.`);
      },
    },
  ];
  const monsterList = monster ? monsterActions(monster) : [];
  const view: 'monster' | 'gm' | 'own' = monster ? 'monster' : tab;

  // A tecla usa sempre a visão atual; a ref evita recriar o listener a cada render.
  const slotHandler = useRef<(index: number) => void>(() => undefined);
  slotHandler.current = (index) => {
    if (view === 'monster') {
      const action = monsterList[index];
      if (action) sendPlan(campaign.id, action.plan({ mode, secret }));
      return;
    }
    if (view === 'gm') {
      const action = gmActions[index];
      if (action && !action.disabled) action.run();
      return;
    }
    const slot = hotbar.pages[hotbar.activePage].slots[index];
    if (slot && !editing) void run(slot);
  };
  const onSlot = useCallback((index: number) => slotHandler.current(index), []);
  const onPage = useCallback((index: number) => {
    setTab('own');
    update((hb) => setActivePage(hb, index));
  }, []);
  useHotbarKeys(onSlot, onPage);

  const ca = monster ? monsterStat(monster, ['CA']) : null;
  const pv = monster ? monsterStat(monster, ['PV', 'HP']) : null;

  return (
    <HudPanel className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-stretch gap-3 p-2.5">
      <div className="flex w-[180px] items-center gap-2.5">
        {monster && selected ? (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
              {monster.imageUrl ? <img src={monster.imageUrl} alt="" className="h-full w-full object-cover" /> : <Skull size={22} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{selected.name}</span>
              <span className="font-num flex gap-2 text-[11px] text-muted-foreground">
                {ca && <span>CA {ca}</span>}
                {pv && <span>PV {pv}</span>}
              </span>
            </span>
            <HudIconButton label="Soltar token" side="top" onClick={() => useMesaStore.getState().selectToken(null)}>
              <X size={14} />
            </HudIconButton>
          </>
        ) : (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Crown size={22} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold">Mestre</span>
              <span className="block text-[11px] leading-tight text-muted-foreground">Clique num monstro no mapa para usar as ações dele</span>
            </span>
          </>
        )}
      </div>

      <div className="w-px bg-border" />

      <div className="flex flex-col gap-1.5">
        <div className="flex h-5 items-center gap-3 text-[11px] text-muted-foreground">
          {view === 'monster' ? (
            <span className="text-primary">Ações do bestiário</span>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'gm'}
                onClick={() => setTab('gm')}
                className={cn('flex h-5 items-center rounded-md px-1.5 text-[11px]', tab === 'gm' ? 'bg-primary/15 text-foreground' : 'hover:text-foreground')}
              >
                Mestre
              </button>
              <PageTabs hotbar={hotbar} editing={editing && tab === 'own'} canEdit selected={tab === 'own'} onPick={() => setTab('own')} />
            </div>
          )}
          {view === 'own' && (
            <button
              type="button"
              onClick={() => useHotbarStore.getState().setEditing(!editing)}
              className={cn('ml-auto flex items-center gap-1 text-[11px]', editing ? 'text-primary' : 'hover:text-foreground')}
            >
              {editing ? <Check size={12} /> : <PencilSimple size={12} />}
              {editing ? 'Pronto' : 'Editar página'}
            </button>
          )}
        </div>

        <div className="flex gap-1.5">
          {view === 'monster' &&
            Array.from({ length: 10 }, (_, i) => {
              const action = monsterList[i];
              return (
                <GmSlot
                  key={i}
                  index={i}
                  label={action?.label}
                  detail={action?.detail}
                  icon={action ? (action.kind === 'attack' ? Sword : MagicWand) : undefined}
                  onClick={action ? () => sendPlan(campaign.id, action.plan({ mode, secret })) : undefined}
                />
              );
            })}
          {view === 'gm' &&
            Array.from({ length: 10 }, (_, i) => {
              const action = gmActions[i];
              return <GmSlot key={i} index={i} label={action?.label} detail={action?.detail} icon={action?.icon} disabled={action?.disabled} onClick={action?.run} />;
            })}
          {view === 'own' &&
            hotbar.pages[hotbar.activePage].slots.map((slot, i) => (
              <HotbarSlotButton
                key={i}
                index={i}
                slot={slot}
                field={undefined}
                editing={editing}
                canEdit
                unavailable={false}
                onUse={() => slot && void run(slot)}
                onRemove={() => update((hb) => setSlot(hb, hb.activePage, i, null))}
                onEmpty={() => {
                  if (!editing) useHotbarStore.getState().setEditing(true);
                  setMacroIndex(i);
                }}
                onDropField={() => undefined}
                onDropSlot={(from) => update((hb) => moveSlot(hb, hb.activePage, from, i))}
              />
            ))}
        </div>
      </div>

      <div className="w-px bg-border" />
      <DiceTray campaignId={campaign.id} />

      <StartCombatDialog campaign={campaign} open={startOpen} onOpenChange={setStartOpen} />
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
