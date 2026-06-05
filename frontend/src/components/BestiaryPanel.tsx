import { useEffect, useRef, useState } from 'react';
import {
  createMonster,
  deleteMonster,
  listMonsters,
  updateMonster,
  uploadCampaignImage,
} from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { Campaign, Monster } from '../types';

export function BestiaryPanel({ campaign, onBack }: { campaign: Campaign; onBack: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [selected, setSelected] = useState<Monster | null>(null);
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setMonsters((await listMonsters(token, campaign.id)).monsters);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao listar');
    }
  }
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add(kind: 'monster' | 'boss') {
    const name = prompt(kind === 'boss' ? 'Nome do boss:' : 'Nome do monstro:');
    if (!name) return;
    const res = await createMonster(token, campaign.id, { name, kind });
    await refresh();
    setSelected(res.monster);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-center gap-3">
        <button className="btn btn-ghost" onClick={onBack}>
          ← Voltar
        </button>
        <h1 className="text-2xl font-bold">Bestiário — {campaign.name}</h1>
        <div className="flex-1" />
        <button className="btn btn-ghost" onClick={() => add('monster')}>
          + Monstro
        </button>
        <button className="btn" onClick={() => add('boss')}>
          + Boss
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {monsters.length === 0 && <div className="text-sm text-zinc-500">Nenhuma criatura ainda.</div>}
        {monsters.map((m) => (
          <button key={m._id} className="card flex items-center gap-3 text-left hover:border-violet-600" onClick={() => setSelected(m)}>
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
              {m.imageUrl && <img src={m.imageUrl} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0">
              <div className="truncate font-semibold">{m.name}</div>
              <span className={`tag ${m.kind === 'boss' ? 'tag-gm' : ''}`}>{m.kind === 'boss' ? 'Boss' : 'Monstro'}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-3 min-h-[18px] text-sm text-red-400">{error}</div>

      {selected && (
        <MonsterEditor
          key={selected._id}
          campaign={campaign}
          monster={selected}
          onClose={() => setSelected(null)}
          onSaved={() => void refresh()}
          onDeleted={() => {
            setSelected(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

function MonsterEditor({
  campaign,
  monster,
  onClose,
  onSaved,
  onDeleted,
}: {
  campaign: Campaign;
  monster: Monster;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const token = useAuthStore((s) => s.token)!;
  const [m, setM] = useState<Monster>(monster);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof Monster>(key: K, value: Monster[K]) {
    setM((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    const res = await updateMonster(token, campaign.id, m._id, {
      name: m.name,
      kind: m.kind,
      imageUrl: m.imageUrl,
      stats: m.stats,
      spells: m.spells,
      attacks: m.attacks,
      customFields: m.customFields,
    });
    setM(res.monster);
    onSaved();
  }

  async function onImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadCampaignImage(token, campaign.id, file);
      set('imageUrl', url);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Falha no upload');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function del() {
    if (!confirm('Excluir esta criatura?')) return;
    await deleteMonster(token, campaign.id, m._id);
    onDeleted();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-[640px] flex-col rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-800 p-4">
          <h2 className="text-lg font-bold">Editar criatura</h2>
          <div className="flex-1" />
          <button className="btn btn-ghost btn-danger" onClick={del}>
            Excluir
          </button>
          <button className="btn" onClick={save}>
            Salvar
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-4 flex gap-4">
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
              {m.imageUrl && <img src={m.imageUrl} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs text-zinc-400">Nome</label>
              <input className="input" value={m.name} onChange={(e) => set('name', e.target.value)} />
              <label className="mb-1 mt-2 block text-xs text-zinc-400">Tipo</label>
              <select className="input w-40" value={m.kind} onChange={(e) => set('kind', e.target.value as Monster['kind'])}>
                <option value="monster">Monstro</option>
                <option value="boss">Boss</option>
              </select>
              <button className="btn btn-ghost mt-2" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? 'Enviando…' : '🖼️ Enviar imagem'}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onImage} />
            </div>
          </div>

          <Group title="Status (CA, PV, etc.)">
            <PairRows
              rows={m.stats}
              onChange={(rows) => set('stats', rows)}
              placeholders={['atributo', 'valor']}
            />
          </Group>

          <Group title="Ataques">
            <ObjectRows
              rows={m.attacks}
              cols={[
                { key: 'name', ph: 'nome' },
                { key: 'bonus', ph: 'bônus' },
                { key: 'damage', ph: 'dano' },
                { key: 'notes', ph: 'obs' },
              ]}
              onChange={(rows) => set('attacks', rows)}
            />
          </Group>

          <Group title="Magias">
            <ObjectRows
              rows={m.spells}
              cols={[
                { key: 'name', ph: 'nome' },
                { key: 'description', ph: 'descrição' },
              ]}
              onChange={(rows) => set('spells', rows)}
            />
          </Group>

          <Group title="Campos personalizados">
            <PairRows
              rows={m.customFields}
              onChange={(rows) => set('customFields', rows)}
              placeholders={['campo', 'valor']}
            />
          </Group>
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 rounded-lg border border-zinc-800 p-3">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">{title}</h3>
      {children}
    </div>
  );
}

function PairRows({
  rows,
  onChange,
  placeholders,
}: {
  rows: { label: string; value: string | number }[];
  onChange: (rows: { label: string; value: string | number }[]) => void;
  placeholders: [string, string];
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          <input
            className="input"
            placeholder={placeholders[0]}
            value={r.label}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
          />
          <input
            className="input"
            placeholder={placeholders[1]}
            value={String(r.value)}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
          />
          <button className="shrink-0 px-2 text-zinc-600 hover:text-red-400" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button className="btn btn-ghost self-start" onClick={() => onChange([...rows, { label: '', value: '' }])}>
        + Linha
      </button>
    </div>
  );
}

type Row = Record<string, string | undefined>;

function ObjectRows({
  rows,
  cols,
  onChange,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rows: any[];
  cols: { key: string; ph: string }[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: (rows: any[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          {cols.map((c) => (
            <input
              key={c.key}
              className="input"
              placeholder={c.ph}
              value={r[c.key] ?? ''}
              onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))}
            />
          ))}
          <button className="shrink-0 px-2 text-zinc-600 hover:text-red-400" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button
        className="btn btn-ghost self-start"
        onClick={() => onChange([...rows, Object.fromEntries(cols.map((c) => [c.key, ''])) as Row])}
      >
        + Linha
      </button>
    </div>
  );
}
