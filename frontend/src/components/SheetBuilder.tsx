import { useEffect, useState } from 'react';
import { getSheet, saveSheetTemplate, updateSheet } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { emitSendMessage, emitUpdateSheetStat } from '../realtime/socket';
import { buildAttributeRoll } from '../sheets/clickToRoll';
import type { CharacterSheet, SheetField, SheetFieldType, SheetSection } from '../types';

interface Props {
  sheetId: string;
  /** 'board' = dentro da mesa (rola no chat, HP via socket); 'library' = biblioteca pessoal. */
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
  { v: 'checkbox', label: 'Sim/Não' },
];

export function SheetBuilder({ sheetId, mode, campaignId, onClose }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [sections, setSections] = useState<SheetSection[]>([]);
  const [hp, setHp] = useState({ current: 0, max: 0 });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [rollResult, setRollResult] = useState('');

  useEffect(() => {
    getSheet(token, sheetId)
      .then((r) => {
        setSheet(r.sheet);
        setSections(r.sheet.sections ?? []);
        setHp(r.sheet.derivedStats?.hp ?? { current: 0, max: 0 });
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'));
  }, [sheetId, token]);

  function patchField(si: number, fi: number, patch: Partial<SheetField>) {
    setSections((prev) =>
      prev.map((s, i) =>
        i !== si ? s : { ...s, fields: s.fields.map((f, j) => (j !== fi ? f : { ...f, ...patch })) },
      ),
    );
    setSaved(false);
  }

  function addField(si: number, label: string, type: SheetFieldType) {
    if (!label.trim()) return;
    const id = `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const base: SheetField = { id, label: label.trim(), type, value: type === 'checkbox' ? false : type === 'number' ? 0 : '' };
    if (type === 'attribute' || type === 'skill') base.modifier = 0;
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: [...s.fields, base] })));
    setSaved(false);
  }

  function removeField(si: number, fi: number) {
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.filter((_, j) => j !== fi) })));
    setSaved(false);
  }

  function addSection(title: string) {
    if (!title.trim()) return;
    setSections((prev) => [...prev, { id: `s_${Date.now()}`, title: title.trim(), fields: [] }]);
    setSaved(false);
  }

  function roll(field: SheetField) {
    const mod = field.modifier ?? 0;
    const cmd = buildAttributeRoll(mod);
    if (mode === 'board' && campaignId) {
      emitSendMessage(campaignId, cmd);
      setRollResult(`Rolado no chat: ${field.label} (${cmd.replace('/r ', '')})`);
    } else {
      const d20 = 1 + Math.floor(Math.random() * 20);
      setRollResult(`${field.label}: 1d20${mod >= 0 ? '+' : ''}${mod} = ${d20 + mod}  [d20=${d20}]`);
    }
  }

  async function save() {
    try {
      await updateSheet(token, sheetId, { sections, derivedStats: { hp } });
      if (mode === 'board' && campaignId) emitUpdateSheetStat(campaignId, sheetId, hp.current, hp.max);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    }
  }

  async function saveAsTemplate() {
    const name = prompt('Nome do modelo:');
    if (!name) return;
    try {
      await saveSheetTemplate(token, name, sections);
      alert('Modelo salvo!');
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao salvar modelo');
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-[640px] flex-col rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-zinc-800 p-4">
          <h2 className="text-lg font-bold">{sheet?.name ?? 'Ficha'}</h2>
          {sheet && <span className="tag">{sheet.templateKey === 'dnd5e' ? 'D&D 5e' : sheet.system}</span>}
          <div className="flex-1" />
          <button className="btn btn-ghost" onClick={saveAsTemplate} disabled={!sheet}>
            Salvar modelo
          </button>
          <button className={`btn ${saved ? 'btn-ghost' : ''}`} onClick={save} disabled={!sheet}>
            {saved ? 'Salvo ✓' : 'Salvar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
        </div>

        {error && <div className="px-4 pt-2 text-sm text-red-400">{error}</div>}
        {rollResult && (
          <div className="border-b border-zinc-800 bg-violet-950/30 px-4 py-2 text-sm text-violet-200">{rollResult}</div>
        )}

        {/* Conteúdo rolável */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {/* HP */}
          <div className="mb-4 rounded-lg border border-zinc-800 p-3">
            <label className="mb-1 block text-xs text-zinc-400">Pontos de Vida (HP)</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                className="input w-20"
                value={hp.current}
                onChange={(e) => {
                  setHp({ ...hp, current: Number(e.target.value) });
                  setSaved(false);
                }}
              />
              <span className="text-zinc-500">/</span>
              <input
                type="number"
                className="input w-20"
                value={hp.max}
                onChange={(e) => {
                  setHp({ ...hp, max: Number(e.target.value) });
                  setSaved(false);
                }}
              />
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-red-950">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                style={{ width: `${hp.max > 0 ? Math.max(0, Math.min(100, (hp.current / hp.max) * 100)) : 0}%` }}
              />
            </div>
          </div>

          {/* Seções */}
          {sections.map((section, si) => (
            <SectionView
              key={section.id}
              section={section}
              onPatch={(fi, p) => patchField(si, fi, p)}
              onRemove={(fi) => removeField(si, fi)}
              onAddField={(label, type) => addField(si, label, type)}
              onRoll={roll}
            />
          ))}

          <AddSection onAdd={addSection} />
        </div>
      </div>
    </div>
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
    <div className="mb-4 rounded-lg border border-zinc-800 p-3">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">{section.title}</h3>
      <div className="flex flex-col gap-2">
        {section.fields.map((f, fi) => (
          <FieldView key={f.id} field={f} onPatch={(p) => onPatch(fi, p)} onRemove={() => onRemove(fi)} onRoll={() => onRoll(f)} />
        ))}
      </div>
      <div className="mt-3 flex gap-2 border-t border-zinc-800 pt-3">
        <input className="input" placeholder="novo campo" value={label} onChange={(e) => setLabel(e.target.value)} />
        <select className="input w-40" value={type} onChange={(e) => setType(e.target.value as SheetFieldType)}>
          {FIELD_TYPES.map((t) => (
            <option key={t.v} value={t.v}>
              {t.label}
            </option>
          ))}
        </select>
        <button
          className="btn shrink-0"
          onClick={() => {
            onAddField(label, type);
            setLabel('');
          }}
          disabled={!label.trim()}
        >
          +
        </button>
      </div>
    </div>
  );
}

function FieldView({
  field,
  onPatch,
  onRemove,
  onRoll,
}: {
  field: SheetField;
  onPatch: (patch: Partial<SheetField>) => void;
  onRemove: () => void;
  onRoll: () => void;
}) {
  const rollable = field.type === 'attribute' || field.type === 'skill';
  return (
    <div className="flex items-center gap-2">
      <span className="w-44 shrink-0 text-sm text-zinc-300">{field.label}</span>
      {field.type === 'longtext' ? (
        <textarea
          className="input min-h-[2.4rem] flex-1"
          rows={2}
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: e.target.value })}
        />
      ) : field.type === 'checkbox' ? (
        <input type="checkbox" checked={Boolean(field.value)} onChange={(e) => onPatch({ value: e.target.checked })} />
      ) : field.type === 'attribute' ? (
        <>
          <input
            type="number"
            className="input w-20"
            title="valor"
            value={Number(field.value ?? 0)}
            onChange={(e) => onPatch({ value: Number(e.target.value) })}
          />
          <input
            type="number"
            className="input w-16"
            title="mod"
            value={field.modifier ?? 0}
            onChange={(e) => onPatch({ modifier: Number(e.target.value) })}
          />
        </>
      ) : field.type === 'skill' ? (
        <>
          <label className="flex items-center gap-1 text-xs text-zinc-500">
            <input type="checkbox" checked={Boolean(field.proficient)} onChange={(e) => onPatch({ proficient: e.target.checked })} />
            prof
          </label>
          <input
            type="number"
            className="input w-16"
            title="mod"
            value={field.modifier ?? 0}
            onChange={(e) => onPatch({ modifier: Number(e.target.value) })}
          />
        </>
      ) : (
        <input
          type={field.type === 'number' ? 'number' : 'text'}
          className="input flex-1"
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: field.type === 'number' ? Number(e.target.value) : e.target.value })}
        />
      )}

      {rollable && (
        <button className="btn btn-ghost shrink-0 px-2 py-1" title="Rolar 1d20 + mod" onClick={onRoll}>
          🎲
        </button>
      )}
      <button className="shrink-0 px-1 text-zinc-600 hover:text-red-400" title="Remover campo" onClick={onRemove}>
        ✕
      </button>
    </div>
  );
}

function AddSection({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('');
  return (
    <div className="flex gap-2">
      <input className="input" placeholder="nova seção" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button
        className="btn btn-ghost shrink-0"
        onClick={() => {
          onAdd(title);
          setTitle('');
        }}
        disabled={!title.trim()}
      >
        + Seção
      </button>
    </div>
  );
}
