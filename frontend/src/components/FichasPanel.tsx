import { useEffect, useState } from 'react';
import { createSheet, deleteSheet, listMySheets, listSheetTemplates } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { SheetBuilder } from './SheetBuilder';
import { CharacterWizardModal } from './CharacterWizardModal';
import type { CharacterSheet, SheetTemplateInfo } from '../types';

export function FichasPanel() {
  const token = useAuthStore((s) => s.token)!;
  const [sheets, setSheets] = useState<CharacterSheet[]>([]);
  const [templates, setTemplates] = useState<SheetTemplateInfo[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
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
    <div className="mx-auto max-w-4xl">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="font-fantasy text-2xl font-bold text-gold-gradient">Biblioteca de Fichas & Tomos</h1>
          <p className="text-sm text-zinc-400">Gerencie suas fichas pessoais ou crie novas com o assistente inteligente.</p>
        </div>
        <button
          onClick={() => setShowWizard(true)}
          className="btn btn-gold text-xs px-4 py-2.5 font-bold shadow-lg glow-gold flex items-center gap-2"
        >
          <span>✨</span> Assistente D&D 5e
        </button>
      </div>

      <div className="card-fantasy mb-6">
        <h2 className="mb-3 font-fantasy text-sm font-bold uppercase tracking-wider text-amber-300">Criar Ficha em Branco</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-zinc-400">Nome do Personagem</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Valerius Vane..." />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Modelo / Sistema</label>
            <select className="input w-52" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
              {templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn" onClick={create} disabled={!name.trim()}>
            + Criar Ficha
          </button>
        </div>
      </div>

      <h2 className="mb-3 font-fantasy text-xs font-bold uppercase tracking-wider text-zinc-500">Minhas Fichas ({sheets.length})</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sheets.length === 0 && <div className="text-sm text-zinc-500 col-span-2">Nenhuma ficha criada ainda. Use o assistente acima!</div>}
        {sheets.map((s) => (
          <div key={s._id} className="card flex items-center justify-between p-4 shadow-md">
            <div>
              <div className="font-semibold text-zinc-200">{s.name}</div>
              <div className="text-xs text-zinc-500 font-mono mt-0.5">
                {s.templateKey === 'dnd5e' ? 'D&D 5e' : s.system}
                {s.campaignId ? ' · vinculada a mesa' : ' · biblioteca pessoal'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn text-xs px-3" onClick={() => setOpenId(s._id)}>
                Abrir
              </button>
              <button className="btn btn-ghost btn-danger text-xs px-2" onClick={() => remove(s._id)}>
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 min-h-[18px] text-sm text-red-400">{error}</div>

      {showWizard && (
        <CharacterWizardModal
          onClose={() => setShowWizard(false)}
          onCreated={(sheetId) => {
            void refresh();
            setOpenId(sheetId);
          }}
        />
      )}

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

