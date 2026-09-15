import { useRef, useState } from 'react';
import { CaretLeft, CaretRight, CloudFog, Hand, MapTrifold, Plus } from '@phosphor-icons/react';
import { toast } from '@/components/ui/sonner';
import { askText } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { useBoardStore } from '../store/useBoardStore';
import { usePresenceStore } from '../store/usePresenceStore';
import { useToolStore } from '../store/useToolStore';
import { useAuthStore } from '../store/useAuthStore';
import { uploadMap } from '../api/client';
import { emitAddToken, emitUpdateGrid } from '../realtime/socket';
import { createSheet } from '../api/client';
import type { Campaign } from '../types';

export function LeftPanel({ campaign, userId }: { campaign: Campaign; userId: string }) {
  const isGm = campaign.role === 'GM';
  const token = useAuthStore((s) => s.token)!;
  const online = usePresenceStore((s) => s.online);
  const grid = useBoardStore((s) => s.grid);
  const tool = useToolStore((s) => s.tool);
  const setTool = useToolStore((s) => s.setTool);
  const brushRadius = useToolStore((s) => s.brushRadius);
  const setBrushRadius = useToolStore((s) => s.setBrushRadius);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  async function onMapFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadMap(token, campaign.id, file);
    } catch (err) {
      toast.error(errorMessage(err, 'Falha no envio do mapa. Use PNG, JPG ou WebP.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function addToken() {
    const name = await askText({
      title: 'Novo token',
      label: 'Nome',
      description: 'Cria o token no mapa e uma ficha vinculada a ele.',
      placeholder: 'Goblin 1',
      confirmLabel: 'Criar token',
    });
    if (!name) return;
    let characterSheetId: string | undefined;
    try {
      const res = await createSheet(token, { campaignId: campaign.id, name });
      characterSheetId = res.sheet._id;
    } catch {
      /* segue sem ficha */
    }
    emitAddToken(campaign.id, { name, imageUrl: '', x: 2, y: 2, ownerId: userId, size: 1, characterSheetId });
  }

  if (collapsed) {
    return (
      <div className="flex flex-col items-center border-r border-white/[0.07] bg-[#050A11] p-2 backdrop-blur-md">
        <button
          onClick={() => setCollapsed(false)}
          className="btn btn-ghost px-2 py-3 text-[#A98BFF] hover:text-white"
          title="Expandir Painel"
        >
          <CaretRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <aside className="relative w-60 shrink-0 border-r border-white/[0.07] bg-[#050A11] p-3.5 text-sm backdrop-blur-lg shadow-xl isolation-isolate">
      {/* Luz ambiente no topo da sidebar */}
      <div
        className="pointer-events-none absolute inset-0 bottom-auto h-[26%] bg-gradient-to-b from-[#2A1B52]/80 to-transparent -z-10"
        aria-hidden="true"
      />

      {/* Cabeçalho do Painel */}
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-2.5">
        <h3 className="text-[13px] font-semibold text-[#E8EDF6]">Mesa e ferramentas</h3>
        <button
          onClick={() => setCollapsed(true)}
          className="text-xs text-[#7C8899] hover:text-[#A98BFF] transition-colors"
          title="Recolher Painel"
        >
          <CaretLeft size={16} />
        </button>
      </div>

      {/* Lista de Jogadores Presenciais */}
      <div className="mb-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 shadow-inner">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#B4BECC]">
            Jogadores online (<span className="font-num">{online.length}</span>)
          </span>
          <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
        </div>
        <ul className="flex flex-col gap-1.5 max-h-32 overflow-y-auto pr-1">
          {online.length === 0 && <li className="text-xs italic text-[#7C8899]">Ninguém online ainda.</li>}
          {online.map((u) => (
            <li key={u.userId} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs text-[#E8EDF6] border border-white/[0.05]">
              <span className="h-2 w-2 rounded-full bg-[#34D399] shadow-sm" />
              <span className="truncate font-medium">{u.username}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Seção de Ferramentas */}
      <h3 className="mb-2.5 text-[11px] font-medium text-[#7C8899]">
        Ferramentas
      </h3>
      <div className="flex flex-col gap-2.5">
        <div className="flex gap-2">
          <button
            className={`btn-ghost flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
              tool === 'select'
                ? 'bg-[#A98BFF]/20 text-[#A98BFF] border-[#A98BFF]/40 shadow-sm'
                : 'text-[#B4BECC]'
            }`}
            onClick={() => setTool('select')}
            title="Navegar & Mover Tokens"
          >
            <Hand size={16} /> Mover
          </button>
          {isGm && (
            <button
              className={`btn-ghost flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                tool === 'fog'
                  ? 'bg-[#8B6BF5]/20 text-[#A98BFF] border-[#8B6BF5]/40 shadow-sm'
                  : 'text-[#B4BECC]'
              }`}
              onClick={() => setTool('fog')}
              title="Pincel de Névoa de Guerra"
            >
              <CloudFog size={16} /> Névoa
            </button>
          )}
        </div>

        {isGm && tool === 'fog' && (
          <div className="rounded-lg border border-[#A98BFF]/20 bg-[#A98BFF]/10 p-2.5">
            <div className="flex justify-between text-xs text-[#E8EDF6] mb-1">
              <span>Pincel da névoa</span>
              <strong className="font-num text-[#A98BFF]">{brushRadius}px</strong>
            </div>
            <input
              type="range"
              min={20}
              max={160}
              value={brushRadius}
              onChange={(e) => setBrushRadius(Number(e.target.value))}
              className="w-full accent-[#A98BFF]"
            />
          </div>
        )}

        {/* Configurações da Grade (Grid) */}
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
          <label className="flex items-center justify-between text-xs text-[#E8EDF6] cursor-pointer">
            <span className="font-medium">Mostrar grade</span>
            <input
              type="checkbox"
              checked={grid.enabled}
              disabled={!isGm}
              onChange={(e) => emitUpdateGrid(campaign.id, { enabled: e.target.checked })}
              className="accent-[#A98BFF] h-4 w-4 rounded border-white/20 bg-black/40"
            />
          </label>

          {isGm && (
            <div className="mt-2 text-xs text-[#B4BECC]">
              <div className="flex justify-between mb-1">
                <span>Tamanho da célula</span>
                <strong className="font-num text-[#A98BFF]">{grid.size}px</strong>
              </div>
              <input
                type="range"
                min={20}
                max={120}
                value={grid.size}
                onChange={(e) => emitUpdateGrid(campaign.id, { size: Number(e.target.value) })}
                className="w-full accent-[#A98BFF]"
              />
            </div>
          )}
        </div>

        {/* Ações do Mestre */}
        {isGm && (
          <div className="mt-2 flex flex-col gap-2 pt-2 border-t border-white/[0.07]">
            <button className="btn btn-ghost text-xs w-full" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? 'Enviando mapa…' : <><MapTrifold size={16} /> Trocar mapa</>}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onMapFile} />

            <button className="btn btn-accent text-xs w-full shadow-md" onClick={addToken}>
              <Plus size={16} /> Novo token
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

