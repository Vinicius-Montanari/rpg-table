import { useEffect, useState } from 'react';
import { createSheet, deleteSheet, listMySheets, listSheetTemplates } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { SheetBuilder } from './SheetBuilder';
import type { CharacterSheet, SheetTemplateInfo } from '../types';

export function FichasPanel() {
  const token = useAuthStore((s) => s.token)!;
  const [sheets, setSheets] = useState<CharacterSheet[]>([]);
  const [templates, setTemplates] = useState<SheetTemplateInfo[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [templateKey, setTemplateKey] = useState('dnd5e');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      const [s, t] = await Promise.all([listMySheets(token), listSheetTemplates(token)]);
      setSheets(s.sheets);
      setTemplates(t.templates);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create() {
    setError('');
    try {
      const res = await createSheet(token, { name, templateKey });
      setName('');
      await refresh();
      setOpenId(res.sheet._id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar ficha');
    }
  }

  async function remove(id: string) {
    if (!confirm('Excluir esta ficha?')) return;
    await deleteSheet(token, id);
    await refresh();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">Fichas</h1>
      <p className="mb-6 text-sm text-zinc-400">Sua biblioteca de fichas. Crie a partir de um modelo e personalize os campos.</p>

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Nova ficha</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-zinc-400">Nome</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do personagem" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Modelo</label>
            <select className="input w-52" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
              {templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn" onClick={create} disabled={!name.trim()}>
            Criar
          </button>
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">Minhas fichas</h2>
      <div className="flex flex-col gap-2">
        {sheets.length === 0 && <div className="text-sm text-zinc-500">Nenhuma ficha ainda.</div>}
        {sheets.map((s) => (
          <div key={s._id} className="card flex items-center gap-3 py-3">
            <div className="flex-1">
              <div className="font-semibold">{s.name}</div>
              <div className="text-xs text-zinc-500">
                {s.templateKey === 'dnd5e' ? 'D&D 5e' : s.system}
                {s.campaignId ? ' · vinculada a campanha' : ' · pessoal'}
              </div>
            </div>
            <button className="btn" onClick={() => setOpenId(s._id)}>
              Abrir
            </button>
            <button className="btn btn-ghost btn-danger" onClick={() => remove(s._id)}>
              Excluir
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 min-h-[18px] text-sm text-red-400">{error}</div>

      {openId && (
        <SheetBuilder
          sheetId={openId}
          mode="library"
          onClose={() => {
            setOpenId(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
