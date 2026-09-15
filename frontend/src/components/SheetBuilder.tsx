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

const ATTRIBUTE_HINTS: Record<string, string> = {
  FOR: 'Força: dano de armas corpo a corpo e testes de atletismo.',
  DES: 'Destreza: iniciativa, acerto com armas ágeis/arcos e esquiva.',
  CON: 'Constituição: resistência física e pontos de vida.',
  INT: 'Inteligência: conhecimentos arcanos, história e investigação.',
  SAB: 'Sabedoria: percepção passiva, intuição e feitiços divinos.',
  CAR: 'Carisma: persuasão, enganação e feitiços de bardo/sorcerer.',
};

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

  function roll(label: string, mod: number) {
    const cmd = buildAttributeRoll(mod);
    if (mode === 'board' && campaignId) {
      emitSendMessage(campaignId, cmd);
      setRollResult(`🎯 Rolado no chat: ${label} (${cmd.replace('/r ', '')})`);
    } else {
      const d20 = 1 + Math.floor(Math.random() * 20);
      setRollResult(`🎯 Teste de ${label}: 1d20${mod >= 0 ? '+' : ''}${mod} = ${d20 + mod} (d20 = ${d20})`);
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
      alert('Modelo salvo com sucesso!');
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao salvar modelo');
    }
  }

  // Separa a seção de Atributos Principais (se existir) dos demais
  const attrSection = sections.find((s) => s.title.toLowerCase().includes('atributo'));
  const otherSections = sections.filter((s) => s !== attrSection);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-[720px] flex-col rounded-2xl border border-white/[0.07] bg-[#060C14] shadow-2xl overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Topo do Grimório */}
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#A98BFF]/30 bg-[#A98BFF]/10 text-xl text-[#A98BFF]">
              📜
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#E8EDF6]">
                {sheet?.name ?? 'Grimório do Personagem'}
              </h2>
              <div className="flex items-center gap-2">
                <span className="tag text-[10px] font-mono text-[#B4BECC] border-white/[0.07]">
                  {sheet?.templateKey === 'dnd5e' ? 'Sistema D&D 5ª Edição' : sheet?.system || 'Sistema Custom'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="btn btn-ghost text-xs" onClick={saveAsTemplate} disabled={!sheet}>
              💾 Salvar Modelo
            </button>
            <button className={`btn ${saved ? 'btn-ghost text-[#34D399]' : 'btn-accent'} text-xs`} onClick={save} disabled={!sheet}>
              {saved ? '✓ Salvo' : 'Guardar Ficha'}
            </button>
            <button className="btn btn-ghost text-xs px-2.5" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {/* Notificações e Alertas */}
        {error && <div className="bg-red-950/40 border-b border-red-500/30 px-6 py-2 text-xs text-red-300">{error}</div>}
        {rollResult && (
          <div className="bg-[#A98BFF]/10 border-b border-[#A98BFF]/30 px-6 py-2.5 text-xs font-semibold text-[#A98BFF] flex items-center justify-between">
            <span>{rollResult}</span>
            <span className="text-[10px] text-[#B4BECC] font-mono">1-Click Roll</span>
          </div>
        )}

        {/* Conteúdo do Grimório */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status Vital: HP Bar */}
          <div className="rounded-xl border border-red-500/20 bg-gradient-to-r from-red-950/30 via-white/[0.02] to-white/[0.02] p-4 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                ❤️ Pontos de Vida (HP)
              </span>
              <span className="text-xs font-num text-[#B4BECC]">
                {hp.current} / {hp.max} PVs
              </span>
            </div>

            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center gap-1">
                <span className="text-xs text-[#7C8899]">Atual:</span>
                <input
                  type="number"
                  className="input w-20 text-center font-num font-bold text-[#34D399]"
                  value={hp.current}
                  onChange={(e) => {
                    setHp({ ...hp, current: Number(e.target.value) });
                    setSaved(false);
                  }}
                />
              </div>
              <span className="text-[#7C8899] font-bold">/</span>
              <div className="flex items-center gap-1">
                <span className="text-xs text-[#7C8899]">Máximo:</span>
                <input
                  type="number"
                  className="input w-20 text-center font-num font-bold text-[#E8EDF6]"
                  value={hp.max}
                  onChange={(e) => {
                    setHp({ ...hp, max: Number(e.target.value) });
                    setSaved(false);
                  }}
                />
              </div>
            </div>

            {/* Barra Visual de Vida */}
            <div className="h-3 overflow-hidden rounded-full bg-black/40 border border-white/[0.07] p-0.5 shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-600 via-emerald-600 to-[#34D399] transition-all duration-300"
                style={{ width: `${hp.max > 0 ? Math.max(0, Math.min(100, (hp.current / hp.max) * 100)) : 0}%` }}
              />
            </div>
          </div>

          {/* Seção Especial: Atributos Principais (Rune Cards) */}
          {attrSection && (
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
              <h3 className="text-xs font-semibold text-[#A98BFF] mb-3">
                ⚔️ Atributos de Habilidade (Clique para Rolar)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                {attrSection.fields.map((f) => {
                  const labelUpper = f.label.substring(0, 3).toUpperCase();
                  const hint = ATTRIBUTE_HINTS[labelUpper] || `${f.label}: clique para realizar um teste.`;
                  const mod = f.modifier ?? 0;
                  const modFormatted = mod >= 0 ? `+${mod}` : `${mod}`;
                  return (
                    <div
                      key={f.id}
                      title={hint}
                      className="rune-card group cursor-pointer"
                      onClick={() => roll(f.label, mod)}
                    >
                      <span className="text-[10px] font-semibold text-[#A98BFF]">
                        {f.label}
                      </span>
                      <span className="font-num text-xl font-bold text-[#E8EDF6] my-1 group-hover:scale-110 transition-transform">
                        {modFormatted}
                      </span>
                      <span className="text-[10px] font-num text-[#7C8899]">
                        Base: {String(f.value ?? 10)}
                      </span>
                      <span className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-[10px] text-[#A98BFF] transition-opacity">
                        🎲
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Demais Seções de Campos */}
          {otherSections.map((section) => {
            const originalIndex = sections.indexOf(section);
            return (
              <SectionView
                key={section.id}
                section={section}
                onPatch={(fi, p) => patchField(originalIndex, fi, p)}
                onRemove={(fi) => removeField(originalIndex, fi)}
                onAddField={(label, type) => addField(originalIndex, label, type)}
                onRoll={(f) => roll(f.label, f.modifier ?? 0)}
              />
            );
          })}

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
    <div className="rounded-xl border border-amber-500/15 bg-zinc-950/60 p-4 shadow-md">
      <h3 className="font-fantasy text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 pb-1 border-b border-amber-500/10">
        {section.title}
      </h3>
      <div className="flex flex-col gap-2.5">
        {section.fields.map((f, fi) => (
          <FieldView key={f.id} field={f} onPatch={(p) => onPatch(fi, p)} onRemove={() => onRemove(fi)} onRoll={() => onRoll(f)} />
        ))}
      </div>
      <div className="mt-4 flex gap-2 border-t border-zinc-800/80 pt-3">
        <input className="input text-xs" placeholder="Novo campo ou habilidade..." value={label} onChange={(e) => setLabel(e.target.value)} />
        <select className="input text-xs w-44" value={type} onChange={(e) => setType(e.target.value as SheetFieldType)}>
          {FIELD_TYPES.map((t) => (
            <option key={t.v} value={t.v}>
              {t.label}
            </option>
          ))}
        </select>
        <button
          className="btn btn-gold text-xs shrink-0 px-3"
          onClick={() => {
            onAddField(label, type);
            setLabel('');
          }}
          disabled={!label.trim()}
        >
          + Adicionar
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
    <div className="flex items-center gap-2.5 rounded-lg border border-zinc-800/60 bg-zinc-900/40 p-2 hover:border-amber-500/20 transition-all">
      <span className="w-40 shrink-0 text-xs font-medium text-zinc-300 truncate">{field.label}</span>
      {field.type === 'longtext' ? (
        <textarea
          className="input min-h-[2.4rem] flex-1 text-xs"
          rows={2}
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: e.target.value })}
        />
      ) : field.type === 'checkbox' ? (
        <input type="checkbox" className="accent-amber-500 h-4 w-4" checked={Boolean(field.value)} onChange={(e) => onPatch({ value: e.target.checked })} />
      ) : field.type === 'attribute' ? (
        <>
          <span className="text-[10px] text-zinc-500">Val:</span>
          <input
            type="number"
            className="input w-16 text-xs text-center"
            title="valor base"
            value={Number(field.value ?? 0)}
            onChange={(e) => onPatch({ value: Number(e.target.value) })}
          />
          <span className="text-[10px] text-zinc-500">Mod:</span>
          <input
            type="number"
            className="input w-16 text-xs font-bold text-amber-300 text-center"
            title="modificador"
            value={field.modifier ?? 0}
            onChange={(e) => onPatch({ modifier: Number(e.target.value) })}
          />
        </>
      ) : field.type === 'skill' ? (
        <>
          <label className="flex items-center gap-1 text-[11px] text-zinc-400 cursor-pointer">
            <input type="checkbox" className="accent-amber-500" checked={Boolean(field.proficient)} onChange={(e) => onPatch({ proficient: e.target.checked })} />
            Proficiente
          </label>
          <span className="text-[10px] text-zinc-500">Bônus:</span>
          <input
            type="number"
            className="input w-16 text-xs font-bold text-amber-300 text-center"
            title="modificador de perícia"
            value={field.modifier ?? 0}
            onChange={(e) => onPatch({ modifier: Number(e.target.value) })}
          />
        </>
      ) : (
        <input
          type={field.type === 'number' ? 'number' : 'text'}
          className="input flex-1 text-xs"
          value={String(field.value ?? '')}
          onChange={(e) => onPatch({ value: field.type === 'number' ? Number(e.target.value) : e.target.value })}
        />
      )}

      {rollable && (
        <button className="btn btn-gold shrink-0 px-2 py-1 text-xs" title="Rolar 1d20 no chat" onClick={onRoll}>
          🎲
        </button>
      )}
      <button className="shrink-0 px-1.5 text-zinc-500 hover:text-red-400 transition-colors text-xs" title="Remover campo" onClick={onRemove}>
        ✕
      </button>
    </div>
  );
}

function AddSection({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('');
  return (
    <div className="flex gap-2 rounded-xl border border-dashed border-zinc-800 p-3">
      <input className="input text-xs" placeholder="Nova seção do grimório (ex: Habilidades Especiais)..." value={title} onChange={(e) => setTitle(e.target.value)} />
      <button
        className="btn btn-ghost shrink-0 text-xs"
        onClick={() => {
          onAdd(title);
          setTitle('');
        }}
        disabled={!title.trim()}
      >
        + Nova Seção
      </button>
    </div>
  );
}

