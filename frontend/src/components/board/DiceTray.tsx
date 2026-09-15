import { useState } from 'react';
import { DiceFive, Minus, Plus } from '@phosphor-icons/react';
import { trayFormula, type RollMode } from '../../hotbar/actions';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { emitSendMessage } from '../../realtime/socket';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const DICE = [4, 6, 8, 10, 12, 20, 100];
const MODES: [RollMode, string][] = [
  ['dis', 'Desvantagem'],
  ['norm', 'Normal'],
  ['adv', 'Vantagem'],
];

function Stepper({ label, value, min, max, signed, onChange }: { label: string; value: number; min: number; max: number; signed?: boolean; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        <button type="button" aria-label={`Diminuir ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))} className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/[0.06]">
          <Minus size={12} />
        </button>
        <span className="font-num w-7 text-center text-[13px] font-semibold text-foreground">{signed && value > 0 ? `+${value}` : value}</span>
        <button type="button" aria-label={`Aumentar ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))} className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/[0.06]">
          <Plus size={12} />
        </button>
      </span>
    </div>
  );
}

export function DiceTray({ campaignId }: { campaignId: string }) {
  const mode = useHotbarStore((s) => s.mode);
  const secret = useHotbarStore((s) => s.secret);
  const [die, setDie] = useState(20);
  const [count, setCount] = useState(1);
  const [mod, setMod] = useState(0);
  const formula = trayFormula({ count, die, mod, mode });

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Bandeja de dados"
              className="flex h-[52px] w-[52px] items-center justify-center self-end rounded-xl border border-border/70 bg-foreground/[0.04] transition-colors hover:bg-primary/15 data-[state=open]:border-primary/35 data-[state=open]:bg-primary/15"
            >
              <DiceFive size={24} />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">Bandeja de dados</TooltipContent>
      </Tooltip>
      <PopoverContent side="top" align="end" sideOffset={12} className="w-[300px] space-y-3 rounded-2xl p-3">
        <p className="text-xs font-medium text-muted-foreground">Bandeja de dados</p>
        <div className="grid grid-cols-7 gap-1">
          {DICE.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={die === d}
              onClick={() => setDie(d)}
              className={cn('font-num h-8 rounded-lg border text-xs', die === d ? 'border-primary/40 bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
            >
              d{d}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stepper label="Quantidade" value={count} min={1} max={20} onChange={setCount} />
          <Stepper label="Modificador" value={mod} min={-20} max={20} signed onChange={setMod} />
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-border p-0.5" role="group" aria-label="Vantagem">
          {MODES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => useHotbarStore.getState().setMode(key)}
              className={cn('h-7 rounded-md text-[11.5px]', mode === key ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center justify-between gap-3 text-xs text-secondary-foreground">
          Só o mestre vê o resultado
          <Switch checked={secret} onCheckedChange={(v) => useHotbarStore.getState().setSecret(v)} />
        </label>
        <Button className="w-full" onClick={() => emitSendMessage(campaignId, `${secret ? '/gmroll' : '/r'} ${formula}`, 'Bandeja de dados')}>
          <DiceFive size={16} />
          Rolar <span className="font-num">{formula}</span>
        </Button>
        <p className="text-[11px] text-muted-foreground">Vantagem, desvantagem e "só o mestre vê" valem também para a barra.</p>
      </PopoverContent>
    </Popover>
  );
}
