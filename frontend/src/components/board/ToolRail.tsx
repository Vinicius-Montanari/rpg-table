import { useRef, useState, type ChangeEvent } from 'react';
import { CloudFog, Crosshair, Cursor, GridFour, ImageSquare, Plus, Ruler } from '@phosphor-icons/react';
import { createSheet, uploadMap } from '../../api/client';
import { emitAddToken, emitUpdateGrid } from '../../realtime/socket';
import { useAuthStore } from '../../store/useAuthStore';
import { useBoardStore } from '../../store/useBoardStore';
import { useMesaStore } from '../../store/useMesaStore';
import { useToolStore, type Tool } from '../../store/useToolStore';
import type { Campaign } from '../../types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/sonner';
import { askText } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { HudIconButton, HudPanel } from './Hud';

export function ToolRail({ campaign, userId, onTokenCreated }: { campaign: Campaign; userId: string; onTokenCreated: () => void }) {
  const isGm = campaign.role === 'GM';
  const token = useAuthStore((s) => s.token)!;
  const tool = useToolStore((s) => s.tool);
  const setToolState = useToolStore((s) => s.setTool);
  const brushRadius = useToolStore((s) => s.brushRadius);
  const setBrushRadius = useToolStore((s) => s.setBrushRadius);
  const grid = useBoardStore((s) => s.grid);
  const [gridOpen, setGridOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function setTool(next: Tool) {
    setGridOpen(false);
    setToolState(next);
  }

  async function onMapFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadMap(token, campaign.id, file);
      toast.success('Mapa trocado');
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
      description: 'Cria o token no centro da vista e uma ficha vinculada a ele.',
      placeholder: 'Goblin 1',
      confirmLabel: 'Criar token',
    });
    if (!name) return;
    let characterSheetId: string | undefined;
    try {
      characterSheetId = (await createSheet(token, { campaignId: campaign.id, name })).sheet._id;
    } catch {
      /* o token entra sem ficha */
    }
    const { x, y } = useMesaStore.getState().viewCenter;
    emitAddToken(campaign.id, { name, imageUrl: '', x, y, ownerId: userId, size: 1, characterSheetId });
    onTokenCreated();
  }

  return (
    <div className="pointer-events-auto relative flex flex-col items-start">
      <HudPanel className="flex w-[52px] flex-col items-center gap-0.5 p-1.5">
        <HudIconButton label="Mover e selecionar" indicator active={tool === 'select'} onClick={() => setTool('select')}>
          <Cursor size={20} />
        </HudIconButton>
        <HudIconButton label="Medir distância" indicator active={tool === 'measure'} onClick={() => setTool('measure')}>
          <Ruler size={20} />
        </HudIconButton>
        <HudIconButton label="Apontar no mapa" indicator active={tool === 'ping'} onClick={() => setTool('ping')}>
          <Crosshair size={20} />
        </HudIconButton>
        {isGm && (
          <>
            <span className="my-1 h-px w-7 bg-border" />
            <HudIconButton label="Revelar névoa (arraste no mapa)" indicator active={tool === 'fog'} onClick={() => setTool('fog')}>
              <CloudFog size={20} />
            </HudIconButton>
            <HudIconButton label="Grade" active={gridOpen} onClick={() => setGridOpen((open) => !open)}>
              <GridFour size={20} />
            </HudIconButton>
            <HudIconButton label={uploading ? 'Enviando mapa…' : 'Trocar mapa'} disabled={uploading} onClick={() => fileRef.current?.click()}>
              <ImageSquare size={20} />
            </HudIconButton>
            <HudIconButton label="Novo token" onClick={addToken}>
              <Plus size={20} />
            </HudIconButton>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onMapFile} />
          </>
        )}
      </HudPanel>

      {isGm && tool === 'fog' && !gridOpen && (
        <HudPanel className="absolute top-0 left-[60px] w-56 p-3">
          <div className="mb-2 flex justify-between text-xs">
            <span>Pincel da névoa</span>
            <span className="font-num text-muted-foreground">{brushRadius} px</span>
          </div>
          <Slider min={20} max={160} step={5} value={[brushRadius]} onValueChange={([v]) => setBrushRadius(v)} aria-label="Tamanho do pincel da névoa" />
        </HudPanel>
      )}

      {isGm && gridOpen && (
        <HudPanel className="absolute top-0 left-[60px] w-56 space-y-3 p-3">
          <label className="flex items-center justify-between gap-3 text-xs">
            Mostrar grade
            <Switch checked={grid.enabled} onCheckedChange={(v) => emitUpdateGrid(campaign.id, { enabled: v })} />
          </label>
          <div>
            <div className="mb-2 flex justify-between text-xs">
              <span>Tamanho da célula</span>
              <span className="font-num text-muted-foreground">{grid.size} px</span>
            </div>
            <Slider min={20} max={120} step={2} value={[grid.size]} onValueChange={([v]) => emitUpdateGrid(campaign.id, { size: v })} aria-label="Tamanho da célula da grade" />
          </div>
        </HudPanel>
      )}
    </div>
  );
}
