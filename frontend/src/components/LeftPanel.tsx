import { useRef, useState } from 'react';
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

  async function onMapFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadMap(token, campaign.id, file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Falha no upload');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function addToken() {
    const name = prompt('Nome do token/personagem:');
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

  return (
    <aside className="panel w-56 shrink-0 border-r p-3 text-sm">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Jogadores online</h3>
      <ul className="mb-4 flex flex-col gap-1">
        {online.length === 0 && <li className="text-xs text-zinc-600">ninguém por aqui…</li>}
        {online.map((u) => (
          <li key={u.userId} className="flex items-center gap-2 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {u.username}
          </li>
        ))}
      </ul>

      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Ferramentas</h3>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            className={`btn btn-ghost flex-1 ${tool === 'select' ? 'ring-2 ring-violet-500' : ''}`}
            onClick={() => setTool('select')}
            title="Mão / seleção"
          >
            ✋ Mover
          </button>
          {isGm && (
            <button
              className={`btn btn-ghost flex-1 ${tool === 'fog' ? 'ring-2 ring-violet-500' : ''}`}
              onClick={() => setTool('fog')}
              title="Pincel de névoa"
            >
              🌫️ Névoa
            </button>
          )}
        </div>

        {isGm && tool === 'fog' && (
          <label className="text-xs text-zinc-400">
            Pincel: {brushRadius}px
            <input
              type="range"
              min={20}
              max={160}
              value={brushRadius}
              onChange={(e) => setBrushRadius(Number(e.target.value))}
              className="w-full"
            />
          </label>
        )}

        <label className="flex items-center justify-between text-xs text-zinc-400">
          <span>Grid</span>
          <input
            type="checkbox"
            checked={grid.enabled}
            disabled={!isGm}
            onChange={(e) => emitUpdateGrid(campaign.id, { enabled: e.target.checked })}
          />
        </label>

        {isGm && (
          <label className="text-xs text-zinc-400">
            Tamanho do grid: {grid.size}px
            <input
              type="range"
              min={20}
              max={120}
              value={grid.size}
              onChange={(e) => emitUpdateGrid(campaign.id, { size: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        )}

        {isGm && (
          <>
            <button className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? 'Enviando…' : '🗺️ Enviar mapa'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onMapFile} />
            <button className="btn" onClick={addToken}>
              ➕ Adicionar token
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
