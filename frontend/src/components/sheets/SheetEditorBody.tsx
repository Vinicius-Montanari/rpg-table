import { useState, type DragEvent } from 'react';
import { DiceFive, Plus, PushPin, X } from '@phosphor-icons/react';
import { isHotbarField } from '../../hotbar/actions';
import type { SheetField, SheetFieldType, SheetSection } from '../../types';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { signed, type SheetEditor } from './useSheetEditor';

export const FIELD_MIME = 'application/x-vtt-field';

export interface SheetHotbarProps {
  canEdit: boolean;
  /** Tecla onde o campo está na barra ("2·3" = página 2, tecla 3), ou null. */
  pinnedKey: (fieldId: string) => string | null;
  onPin: (field: SheetField) => void;
  onUse: (field: SheetField) => void;
}

const FIELD_TYPES: { v: SheetFieldType; label: string }[] = [
  { v: 'number', label: 'Número' },
  { v: 'text', label: 'Texto' },
  { v: 'longtext', label: 'Texto longo' },
  { v: 'attribute', label: 'Atributo (rolável)' },
  { v: 'skill', label: 'Perícia (rolável)' },
  { v: 'attack', label: 'Ataque' },
  { v: 'spell', label: 'Magia' },
  { v: 'item', label: 'Item' },
  { v: 'resource', label: 'Recurso (atual e total)' },
  { v: 'checkbox', label: 'Sim ou não' },
];

const ATTRIBUTE_HINTS: Record<string, string> = {
  FOR: 'Força: dano corpo a corpo e testes de Atletismo.',
  DES: 'Destreza: iniciativa, armas ágeis e à distância, esquiva.',
  CON: 'Constituição: resistência física e pontos de vida.',
  INT: 'Inteligência: conhecimento arcano, história e investigação.',
  SAB: 'Sabedoria: percepção, intuição e magia divina.',
  CAR: 'Carisma: persuasão, enganação e magia de bardo e feiticeiro.',
};

function startFieldDrag(e: DragEvent, fieldId: string) {
  e.dataTransfer.setData(FIELD_MIME, fieldId);
  e.dataTransfer.effectAllowed = 'copy';
}

export function SheetEditorBody({ editor, compact = false, hotbar }: { editor: SheetEditor; compact?: boolean; hotbar?: SheetHotbarProps }) {
  const { sections, hp, loadError } = editor;
  const attrSection = sections.find((s) => s.title.toLowerCase().includes('atributo'));
  const otherSections = sections.filter((s) => s !== attrSection);
  const hpPercent = hp.max > 0 ? Math.max(0, Math.min(100, (hp.current / hp.max) * 100)) : 0;
  const canDrag = !!hotbar?.canEdit;

  return (
    <div className="space-y-5">
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      <section className="rounded-2xl border border-border/60 bg-card p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">Pontos de vida</h3>
          <span className="font-num text-sm text-muted-foreground">
            {hp.current} / {hp.max}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field id="hp-current" label="Atuais" className="w-28">
            <Input id="hp-current" type="number" className="font-num" value={hp.current} onChange={(e) => editor.setHp({ ...hp, current: Number(e.target.value) })} />
          </Field>
          <Field id="hp-max" label="Máximos" className="w-28">
            <Input id="hp-max" type="number" className="font-num" value={hp.max} onChange={(e) => editor.setHp({ ...hp, max: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn('h-full rounded-full transition-all', hpPercent > 50 ? 'bg-success' : hpPercent > 25 ? 'bg-warning' : 'bg-destructive')} style={{ width: `${hpPercent}%` }} />
        </div>
      </section>

      {attrSection && (
        <section>
          <h3 className="text-[15px] font-semibold">{attrSection.title}</h3>
          <p className="mb-3 text-xs text-muted-foreground">
            Clique num atributo para rolar um teste{hotbar ? '; arraste para colocar na barra' : ''}.
          </p>
          <div className={cn('grid grid-cols-3 gap-2', !compact && 'sm:grid-cols-6')}>
            {attrSection.fields.map((f) => {
              const key = f.label.substring(0, 3).toUpperCase();
              const mod = f.modifier ?? 0;
              return (
                <Tooltip key={f.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      draggable={canDrag}
                      onDragStart={(e) => startFieldDrag(e, f.id)}
                      onClick={() => (hotbar ? hotbar.onUse(f) : editor.roll(f.label, mod))}
                      className="flex flex-col items-center rounded-xl border border-border/60 bg-card px-2 py-3 transition-colors hover:border-primary/40"
                    >
                      <span className="text-xs text-muted-foreground">{f.label}</span>
                      <span className="font-num text-xl font-semibold">{signed(mod)}</span>
                      <span className="font-num text-[11px] text-muted-foreground">{String(f.value ?? 10)}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{ATTRIBUTE_HINTS[key] ?? `${f.label}: clique para testar.`}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </section>
      )}

      {otherSections.map((section) => {
        const index = sections.indexOf(section);
        return (
          <SectionView
            key={section.id}
            section={section}
            compact={compact}
            hotbar={hotbar}
            onPatch={(fi, p) => editor.patchField(index, fi, p)}
            onRemove={(fi) => editor.removeField(index, fi)}
            onAddField={(label, type) => editor.addField(index, label, type)}
            onRoll={(f) => editor.roll(f.label, f.modifier ?? 0)}
          />
        );
      })}

      <AddSection onAdd={editor.addSection} />
    </div>
  );
}

function SectionView({
  section,
  compact,
  hotbar,
  onPatch,
  onRemove,
  onAddField,
  onRoll,
}: {
  section: SheetSection;
  compact: boolean;
  hotbar?: SheetHotbarProps;
  onPatch: (fi: number, patch: Partial<SheetField>) => void;
  onRemove: (fi: number) => void;
  onAddField: (label: string, type: SheetFieldType) => void;
  onRoll: (f: SheetField) => void;
}) {
  const [label, setLabel] = useState('');
  const [type, setType] = useState<SheetFieldType>('number');

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4">
      <h3 className="text-[15px] font-semibold">{section.title}</h3>
      <div className="mt-3 flex flex-col gap-1">
        {section.fields.map((f, fi) => (
          <FieldRow key={f.id} field={f} compact={compact} hotbar={hotbar} onPatch={(p) => onPatch(fi, p)} onRemove={() => onRemove(fi)} onRoll={() => onRoll(f)} />
        ))}
      </div>
      <form
        className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          onAddField(label, type);
          setLabel('');
        }}
      >
        <Input aria-label="Nome do novo campo" className="min-w-40 flex-1" placeholder="Novo campo" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Select value={type} onValueChange={(v) => setType(v as SheetFieldType)}>
          <SelectTrigger className="w-44" aria-label="Tipo do campo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELD_TYPES.map((t) => (
              <SelectItem key={t.v} value={t.v}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="outline" disabled={!label.trim()}>
          <Plus size={16} />
          Adicionar campo
        </Button>
      </form>
    </section>
  );
}

function MiniNumber({ label, value, min, max, onChange }: { label: string; value: number | undefined; min?: number; max?: number; onChange: (v: number | undefined) => void }) {
  return (
    <label className="flex flex-col gap-0.5 text-[10.5px] text-muted-foreground">
      {label}
      <Input
        type="number"
        min={min}
        max={max}
        className="font-num h-8 w-16 px-2 text-center text-[13px]"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </label>
  );
}

function MiniText({ label, value, placeholder, className, onChange }: { label: string; value: string | undefined; placeholder: string; className: string; onChange: (v: string | undefined) => void }) {
  return (
    <label className="flex flex-col gap-0.5 text-[10.5px] text-muted-foreground">
      {label}
      <Input className={cn('font-num h-8 px-2 text-[13px]', className)} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value.trim() === '' ? undefined : e.target.value)} />
    </label>
  );
}

function FieldRow({
  field,
  compact,
  hotbar,
  onPatch,
  onRemove,
  onRoll,
}: {
  field: SheetField;
  compact: boolean;
  hotbar?: SheetHotbarProps;
  onPatch: (patch: Partial<SheetField>) => void;
  onRemove: () => void;
  onRoll: () => void;
}) {
  const id = `field-${field.id}`;
  const usable = !!hotbar && isHotbarField(field);
  const localRoll = !hotbar && (field.type === 'attribute' || field.type === 'skill');
  const pinned = usable ? hotbar!.pinnedKey(field.id) : null;

  return (
    <div
      draggable={usable && hotbar!.canEdit}
      onDragStart={(e) => startFieldDrag(e, field.id)}
      className={cn('flex flex-wrap items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-foreground/[0.03]', usable && hotbar!.canEdit && 'cursor-grab active:cursor-grabbing')}
    >
      <label htmlFor={id} className={cn('shrink-0 truncate text-[13px] font-medium', compact ? 'w-full' : 'w-40')}>
        {field.label}
      </label>

      {field.type === 'longtext' ? (
        <Textarea id={id} rows={2} className="min-h-[2.5rem] flex-1" value={String(field.value ?? '')} onChange={(e) => onPatch({ value: e.target.value })} />
      ) : field.type === 'checkbox' ? (
        <Switch id={id} checked={Boolean(field.value)} onCheckedChange={(v) => onPatch({ value: v })} />
      ) : field.type === 'attribute' ? (
        <>
          <Input id={id} type="number" aria-label={`${field.label}: valor`} className="font-num w-20 text-center" value={Number(field.value ?? 0)} onChange={(e) => onPatch({ value: Number(e.target.value) })} />
          <span className="text-xs text-muted-foreground">Mod.</span>
          <Input type="number" aria-label={`${field.label}: modificador`} className="font-num w-20 text-center" value={field.modifier ?? 0} onChange={(e) => onPatch({ modifier: Number(e.target.value) })} />
        </>
      ) : field.type === 'skill' ? (
        <>
          <Switch id={id} aria-label={`${field.label}: proficiente`} checked={Boolean(field.proficient)} onCheckedChange={(v) => onPatch({ proficient: v })} />
          <span className="text-xs text-muted-foreground">Proficiente · bônus</span>
          <Input type="number" aria-label={`${field.label}: bônus`} className="font-num w-20 text-center" value={field.modifier ?? 0} onChange={(e) => onPatch({ modifier: Number(e.target.value) })} />
        </>
      ) : field.type === 'attack' ? (
        <>
          <MiniNumber label="Acerto" value={field.attackBonus} onChange={(v) => onPatch({ attackBonus: v })} />
          <MiniText label="Dano" placeholder="1d8+3" className="w-24" value={field.damage} onChange={(v) => onPatch({ damage: v })} />
          <MiniText label="Tipo" placeholder="cortante" className="w-24" value={field.damageType} onChange={(v) => onPatch({ damageType: v })} />
        </>
      ) : field.type === 'spell' ? (
        <>
          <MiniNumber label="Nível" min={0} max={9} value={field.spellLevel} onChange={(v) => onPatch({ spellLevel: v })} />
          <MiniNumber label="Acerto" value={field.attackBonus} onChange={(v) => onPatch({ attackBonus: v })} />
          <MiniNumber label="CD" value={field.saveDc} onChange={(v) => onPatch({ saveDc: v })} />
          <MiniText label="TR" placeholder="DES" className="w-14" value={field.saveAbility} onChange={(v) => onPatch({ saveAbility: v })} />
          <MiniText label="Dano" placeholder="2d8" className="w-20" value={field.damage} onChange={(v) => onPatch({ damage: v })} />
          <MiniText label="Cura" placeholder="1d8+3" className="w-20" value={field.heal} onChange={(v) => onPatch({ heal: v })} />
        </>
      ) : field.type === 'item' ? (
        <>
          <MiniNumber label="Qtd." min={0} value={field.quantity} onChange={(v) => onPatch({ quantity: v })} />
          <MiniText label="Cura" placeholder="2d4+2" className="w-20" value={field.heal} onChange={(v) => onPatch({ heal: v })} />
          <MiniText label="Dano" placeholder="1d6" className="w-20" value={field.damage} onChange={(v) => onPatch({ damage: v })} />
        </>
      ) : field.type === 'resource' ? (
        <>
          <MiniNumber label="Restantes" min={0} value={Number(field.value ?? 0)} onChange={(v) => onPatch({ value: v ?? 0 })} />
          <MiniNumber label="Total" min={0} value={field.max} onChange={(v) => onPatch({ max: v })} />
        </>
      ) : (
        <Input
          id={id}
          type={field.type === 'number' ? 'number' : 'text'}
          className={cn('flex-1', field.type === 'number' && 'font-num')}
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: field.type === 'number' ? Number(e.target.value) : e.target.value })}
        />
      )}

      <div className="ml-auto flex items-center gap-1">
        {usable && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!pinned && !hotbar!.canEdit}
            className={cn('h-8 gap-1 px-2 text-xs', pinned && 'text-primary')}
            onClick={() => !pinned && hotbar!.onPin(field)}
            aria-label={pinned ? `${field.label} está na barra, tecla ${pinned}` : `Fixar ${field.label} na barra`}
          >
            <PushPin size={14} />
            {pinned ? pinned : 'Fixar'}
          </Button>
        )}
        {(usable || localRoll) && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Usar ${field.label}`} onClick={() => (usable ? hotbar!.onUse(field) : onRoll())}>
                <DiceFive size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{usable ? 'Usar agora' : 'Rolar 1d20'}</TooltipContent>
          </Tooltip>
        )}
        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={`Remover ${field.label}`} onClick={onRemove}>
          <X size={16} />
        </Button>
      </div>
    </div>
  );
}

function AddSection({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('');
  return (
    <form
      className="flex flex-wrap gap-2 rounded-2xl border border-dashed border-border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(title);
        setTitle('');
      }}
    >
      <Input aria-label="Nome da nova seção" className="min-w-48 flex-1" placeholder="Nova seção, por exemplo Habilidades de classe" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Button type="submit" variant="outline" disabled={!title.trim()}>
        <Plus size={16} />
        Adicionar seção
      </Button>
    </form>
  );
}
