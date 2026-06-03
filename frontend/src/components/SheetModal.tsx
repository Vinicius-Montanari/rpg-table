import { useEffect, useState } from 'react';
import { getSheet, updateSheet } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { emitSendMessage, emitUpdateSheetStat } from '../realtime/socket';
import { buildAttributeRoll } from '../sheets/clickToRoll';
import type { CharacterSheet } from '../types';

export function SheetModal({
  sheetId,
  campaignId,
  onClose,
}: {
  sheetId: string;
  campaignId: string;
  onClose: () => void;
}) {
  const token = useAuthStore((s) => s.token)!;
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [error, setError] = useState('');
  const [hpCurrent, setHpCurrent] = useState(0);
  const [hpMax, setHpMax] = useState(0);
  const [attrName, setAttrName] = useState('');
  const [attrValue, setAttrValue] = useState(10);
  const [attrMod, setAttrMod] = useState(0);

  useEffect(() => {
    getSheet(token, sheetId)
      .then((res) => {
        setSheet(res.sheet);
        setHpCurrent(res.sheet.derivedStats.hp.current);
        setHpMax(res.sheet.derivedStats.hp.max);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar ficha'));
  }, [sheetId, token]);

  function applyHp() {
    emitUpdateSheetStat(campaignId, sheetId, hpCurrent, hpMax);
  }

  async function addAttribute() {
    if (!sheet || !attrName.trim()) return;
    const attributes = {
      ...sheet.attributes,
      [attrName.trim().toLowerCase()]: { value: attrValue, modifier: attrMod },
    };
    const res = await updateSheet(token, sheetId, { attributes });
    setSheet(res.sheet);
    setAttrName('');
    setAttrValue(10);
    setAttrMod(0);
  }

  const attrs = sheet ? Object.entries(sheet.attributes) : [];
  const hpPct = hpMax > 0 ? Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 transition-all duration-200"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-[460px] overflow-auto rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-lg font-bold">{sheet?.name ?? 'Ficha'}</h2>
          <span className="tag">{sheet?.system}</span>
          <div className="flex-1" />
          <button className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        {sheet && (
          <>
            <section className="mt-2">
              <label className="mb-1 block text-xs text-zinc-400">Pontos de Vida (HP)</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  className="input w-20"
                  value={hpCurrent}
                  onChange={(e) => setHpCurrent(Number(e.target.value))}
                />
                <span className="text-zinc-500">/</span>
                <input
                  type="number"
                  className="input w-20"
                  value={hpMax}
                  onChange={(e) => setHpMax(Number(e.target.value))}
                />
                <button className="btn" onClick={applyHp}>
                  Aplicar
                </button>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-red-950">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-200"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </section>

            <section className="mt-4">
              <label className="mb-1 block text-xs text-zinc-400">
                Atributos (clique no dado para rolar 1d20 + modificador)
              </label>
              {attrs.length === 0 && <div className="text-xs text-zinc-600">Nenhum atributo ainda.</div>}
              {attrs.map(([name, a]) => (
                <div
                  key={name}
                  className="grid grid-cols-[1fr_3rem_3rem_2.5rem] items-center gap-2 border-b border-zinc-800 py-1.5"
                >
                  <span className="capitalize text-zinc-200">{name}</span>
                  <span className="text-center text-zinc-400">{a.value}</span>
                  <span className="text-center font-semibold text-violet-300">
                    {a.modifier >= 0 ? `+${a.modifier}` : a.modifier}
                  </span>
                  <button
                    className="btn btn-ghost px-2 py-1"
                    title="Rolar"
                    onClick={() => emitSendMessage(campaignId, buildAttributeRoll(a.modifier))}
                  >
                    🎲
                  </button>
                </div>
              ))}

              <div className="mt-3 flex gap-2">
                <input
                  className="input"
                  placeholder="atributo"
                  value={attrName}
                  onChange={(e) => setAttrName(e.target.value)}
                />
                <input
                  className="input w-16"
                  type="number"
                  title="valor"
                  value={attrValue}
                  onChange={(e) => setAttrValue(Number(e.target.value))}
                />
                <input
                  className="input w-16"
                  type="number"
                  title="modificador"
                  value={attrMod}
                  onChange={(e) => setAttrMod(Number(e.target.value))}
                />
                <button className="btn shrink-0" onClick={addAttribute} disabled={!attrName.trim()}>
                  +
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
