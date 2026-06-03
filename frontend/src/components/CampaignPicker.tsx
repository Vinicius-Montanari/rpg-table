import { useEffect, useState } from 'react';
import { createCampaign, joinCampaign, listCampaigns } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { Campaign } from '../types';

export function CampaignPicker({ onPick }: { onPick: (c: Campaign) => void }) {
  const token = useAuthStore((s) => s.token)!;
  const logout = useAuthStore((s) => s.logout);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      const res = await listCampaigns(token);
      setCampaigns(res.campaigns);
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
      const res = await createCampaign(token, name);
      setName('');
      await refresh();
      onPick(res.campaign);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar');
    }
  }

  async function handleJoin() {
    setError('');
    try {
      const res = await joinCampaign(token, code.trim().toUpperCase());
      setCode('');
      await refresh();
      onPick(res.campaign);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao entrar');
    }
  }

  return (
    <div className="flex h-full items-center justify-center bg-zinc-950 text-zinc-200">
      <div className="card w-[480px]">
        <h1 className="text-xl font-bold">Suas campanhas</h1>
        <p className="mb-4 text-sm text-zinc-400">Escolha uma mesa, crie uma nova ou entre por código.</p>

        <div className="mb-4 flex flex-col gap-2">
          {campaigns.length === 0 && <div className="text-sm text-zinc-500">Nenhuma campanha ainda.</div>}
          {campaigns.map((c) => (
            <button
              key={c.id}
              className="btn btn-ghost flex items-center justify-between"
              onClick={() => onPick(c)}
            >
              <span>{c.name}</span>
              <span className={`tag ${c.role === 'GM' ? 'tag-gm' : ''}`}>{c.role}</span>
            </button>
          ))}
        </div>

        <label className="mb-1 block text-xs text-zinc-400">Criar nova campanha</label>
        <div className="flex gap-2">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da mesa" />
          <button className="btn shrink-0" onClick={handleCreate} disabled={!name.trim()}>
            Criar
          </button>
        </div>

        <label className="mb-1 mt-3 block text-xs text-zinc-400">Entrar por código de convite</label>
        <div className="flex gap-2">
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD1234" />
          <button className="btn shrink-0" onClick={handleJoin} disabled={!code.trim()}>
            Entrar
          </button>
        </div>

        <div className="mt-2 min-h-[18px] text-sm text-red-400">{error}</div>
        <div className="mt-3 text-center">
          <span className="cursor-pointer text-sm text-violet-300 hover:text-violet-200" onClick={logout}>
            Sair da conta
          </span>
        </div>
      </div>
    </div>
  );
}
