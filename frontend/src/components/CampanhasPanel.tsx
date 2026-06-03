import { useEffect, useState } from 'react';
import { createCampaign, joinCampaign, listCampaigns } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { Campaign, CampaignSystem } from '../types';

export function CampanhasPanel({
  onEnter,
  onManage,
}: {
  onEnter: (c: Campaign) => void;
  onManage: (c: Campaign) => void;
}) {
  const token = useAuthStore((s) => s.token)!;
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [name, setName] = useState('');
  const [system, setSystem] = useState<CampaignSystem>('dnd5e');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setCampaigns((await listCampaigns(token)).campaigns);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao listar');
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate() {
    setError('');
    try {
      await createCampaign(token, { name, system });
      setName('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar');
    }
  }

  async function handleJoin() {
    setError('');
    try {
      await joinCampaign(token, code.trim().toUpperCase());
      setCode('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao entrar');
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">Campanhas</h1>
      <p className="mb-6 text-sm text-zinc-400">Crie uma mesa, entre por código ou abra uma existente.</p>

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {/* Criar */}
        <div className="card">
          <h2 className="mb-3 font-semibold">Nova campanha</h2>
          <label className="mb-1 block text-xs text-zinc-400">Nome</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da mesa" />
          <label className="mb-1 mt-3 block text-xs text-zinc-400">Sistema</label>
          <select className="input" value={system} onChange={(e) => setSystem(e.target.value as CampaignSystem)}>
            <option value="dnd5e">D&D 5e</option>
            <option value="custom">Personalizada</option>
          </select>
          <button className="btn mt-4 w-full" onClick={handleCreate} disabled={!name.trim()}>
            Criar campanha
          </button>
        </div>

        {/* Entrar por código */}
        <div className="card">
          <h2 className="mb-3 font-semibold">Entrar por convite</h2>
          <label className="mb-1 block text-xs text-zinc-400">Código de convite</label>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD1234" />
          <button className="btn mt-4 w-full" onClick={handleJoin} disabled={!code.trim()}>
            Entrar
          </button>
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">Minhas campanhas</h2>
      <div className="flex flex-col gap-2">
        {campaigns.length === 0 && <div className="text-sm text-zinc-500">Nenhuma campanha ainda.</div>}
        {campaigns.map((c) => (
          <div key={c.id} className="card flex items-center gap-3 py-3">
            <div className="flex-1">
              <div className="font-semibold">{c.name}</div>
              <div className="text-xs text-zinc-500">
                {c.system === 'dnd5e' ? 'D&D 5e' : 'Personalizada'} · convite {c.invite_code}
              </div>
            </div>
            <span className={`tag ${c.role === 'GM' ? 'tag-gm' : ''}`}>{c.role}</span>
            {c.role === 'GM' && (
              <button className="btn btn-ghost" onClick={() => onManage(c)}>
                Gerenciar
              </button>
            )}
            <button className="btn" onClick={() => onEnter(c)}>
              Entrar na mesa
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 min-h-[18px] text-sm text-red-400">{error}</div>
    </div>
  );
}
