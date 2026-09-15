import { useEffect, useState } from 'react';
import { DiceFive, FloppyDisk, Plus, X } from '@phosphor-icons/react';
import { getSheet, saveSheetTemplate, updateSheet } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { emitSendMessage, emitUpdateSheetStat } from '../realtime/socket';
import { buildAttributeRoll } from '../sheets/clickToRoll';
import type { CharacterSheet, SheetField, SheetFieldType, SheetSection } from '../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { askText } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { sheetSystemLabel } from '@/lib/sheetLabels';
import { cn } from '@/lib/utils';

interface Props {
  sheetId: string;
  /** 'board' = dentro da mesa (rola no chat, PV via socket); 'library' = biblioteca pessoal. */
  mode: 'board' | 'library';
  campaignId?: string;
  onClose: () => void;
}

const FIELD_TYPES: { v: SheetFieldType; label: string }[] = [
  { v: 'number', label: 'Número' },
  { v: 'text', label: 'Texto' },
  { v: 'longtext', label: 'Texto longo' },
  { v: 'attribute', label: 'Atributo (rolável)' },
  { v: 'skill', label: 'Perícia (rolável)' },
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

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const isNumeric = (t: SheetFieldType) => t === 'number' || t === 'resource';

export function SheetBuilder({ sheetId, mode, campaignId, onClose }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [sections, setSections] = useState<SheetSection[]>([]);
  const [hp, setHp] = useState({ current: 0, max: 0 });
  const [loadError, setLoadError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSheet(token, sheetId)
      .then((r) => {
        setSheet(r.sheet);
        setSections(r.sheet.sections ?? []);
        setHp(r.sheet.derivedStats?.hp ?? { current: 0, max: 0 });
      })
      .catch((e) => setLoadError(errorMessage(e, 'Não foi possível carregar a ficha.')));
  }, [sheetId, token]);

  function patchField(si: number, fi: number, patch: Partial<SheetField>) {
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.map((f, j) => (j !== fi ? f : { ...f, ...patch })) })));
    setDirty(true);
  }

  function addField(si: number, label: string, type: SheetFieldType) {
    if (!label.trim()) return;
    const id = `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const base: SheetField = { id, label: label.trim(), type, value: type === 'checkbox' ? false : type === 'number' ? 0 : '' };
    if (type === 'attribute' || type === 'skill') base.modifier = 0;
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: [...s.fields, base] })));
    setDirty(true);
  }

  function removeField(si: number, fi: number) {
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.filter((_, j) => j !== fi) })));
    setDirty(true);
  }

  function addSection(title: string) {
    if (!title.trim()) return;
    setSections((prev) => [...prev, { id: `s_${Date.now()}`, title: title.trim(), fields: [] }]);
    setDirty(true);
  }

  function roll(label: string, mod: number) {
    const cmd = buildAttributeRoll(mod);
    if (mode === 'board' && campaignId) {
      emitSendMessage(campaignId, cmd);
      toast(`${label}: rolado no chat`, { description: cmd.replace('/r ', '') });
    } else {
      const d20 = 1 + Math.floor(Math.random() * 20);
      toast(`Teste de ${label}: ${d20 + mod}`, { description: `1d20${signed(mod)} (d20 = ${d20})` });
    }
  }

  async function save() {
    setSaving(true);
    try {
      await updateSheet(token, sheetId, { sections, derivedStats: { hp } });
      if (mode === 'board' && campaignId) emitUpdateSheetStat(campaignId, sheetId, hp.current, hp.max);
      setDirty(false);
      toast.success('Ficha salva');
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível salvar a ficha.'));
    } finally {
      setSaving(false);
    }
  }

  async function saveAsTemplate() {
    const name = await askText({
      title: 'Salvar como modelo',
      label: 'Nome do modelo',
      description: 'O modelo guarda as seções e os campos desta ficha para criar outras iguais.',
      placeholder: 'Minha ficha de Tormenta20',
      confirmLabel: 'Salvar modelo',
    });
    if (!name) return;
    try {
      await saveSheetTemplate(token, name, sections);
      toast.success(`Modelo "${name}" salvo`);
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível salvar o modelo.'));
    }
  }

  const attrSection = sections.find((s) => s.title.toLowerCase().includes('atributo'));
  const otherSections = sections.filter((s) => s !== attrSection);
  const hpPercent = hp.max > 0 ? Math.max(0, Math.min(100, (hp.current / hp.max) * 100)) : 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-border/60 px-6 py-4 pr-14">
          <div className="min-w-0">
            <DialogTitle className="truncate">{sheet?.name ?? 'Ficha'}</DialogTitle>
            <DialogDescription>{sheet ? sheetSystemLabel(sheet) : 'Carregando…'}</DialogDescription>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={saveAsTemplate} disabled={!sheet}>
              <FloppyDisk size={16} />
              Salvar como modelo
            </Button>
            <Button size="sm" onClick={save} disabled={!sheet || saving || !dirty}>
              {saving ? 'Salvando…' : dirty ? 'Salvar ficha' : 'Salvo'}
            </Button>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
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
                <Input
                  id="hp-current"
                  type="number"
                  className="font-num"
                  value={hp.current}
                  onChange={(e) => {
                    setHp({ ...hp, current: Number(e.target.value) });
                    setDirty(true);
                  }}
                />
              </Field>
              <Field id="hp-max" label="Máximos" className="w-28">
                <Input
                  id="hp-max"
                  type="number"
                  className="font-num"
                  value={hp.max}
                  onChange={(e) => {
                    setHp({ ...hp, max: Number(e.target.value) });
                    setDirty(true);
                  }}
                />
              </Field>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full transition-all', hpPercent > 50 ? 'bg-success' : hpPercent > 25 ? 'bg-warning' : 'bg-destructive')}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </section>

          {attrSection && (
            <section>
              <h3 className="text-[15px] font-semibold">{attrSection.title}</h3>
              <p className="mb-3 text-xs text-muted-foreground">Clique num atributo para rolar um teste.</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {attrSection.fields.map((f) => {
                  const key = f.label.substring(0, 3).toUpperCase();
                  const mod = f.modifier ?? 0;
                  return (
                    <Tooltip key={f.id}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => roll(f.label, mod)}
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
                onPatch={(fi, p) => patchField(index, fi, p)}
                onRemove={(fi) => removeField(index, fi)}
                onAddField={(label, type) => addField(index, label, type)}
                onRoll={(f) => roll(f.label, f.modifier ?? 0)}
              />
            );
          })}

          <AddSection onAdd={addSection} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SectionView({
  section,
  onPatch,
  onRemove,
  onAddField,
  onRoll,
}: {
  section: SheetSection;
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
          <FieldRow key={f.id} field={f} onPatch={(p) => onPatch(fi, p)} onRemove={() => onRemove(fi)} onRoll={() => onRoll(f)} />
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

function FieldRow({ field, onPatch, onRemove, onRoll }: { field: SheetField; onPatch: (patch: Partial<SheetField>) => void; onRemove: () => void; onRoll: () => void }) {
  const rollable = field.type === 'attribute' || field.type === 'skill';
  const id = `field-${field.id}`;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-foreground/[0.03]">
      <label htmlFor={id} className="w-40 shrink-0 truncate text-[13px] font-medium">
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
      ) : (
        <Input
          id={id}
          type={isNumeric(field.type) ? 'number' : 'text'}
          className={cn('flex-1', isNumeric(field.type) && 'font-num')}
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: isNumeric(field.type) ? Number(e.target.value) : e.target.value })}
        />
      )}

      <div className="ml-auto flex items-center gap-1">
        {rollable && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Rolar ${field.label}`} onClick={onRoll}>
                <DiceFive size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Rolar 1d20</TooltipContent>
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
