import { useEffect, useRef } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { useToolStore } from '../store/useToolStore';
import { snapToCell } from '../board/grid';
import { emitMoveToken, emitUpdateFog } from '../realtime/socket';
import { throttle } from '../utils/throttle';
import type { CampaignRole, FogReveal, Token } from '../types';

interface Props {
  campaignId: string;
  userId: string;
  role: CampaignRole;
  onOpenSheet: (sheetId: string) => void;
  onContextMenu: (payload: { x: number; y: number; token: Token | null }) => void;
}

interface Camera {
  scale: number;
  offsetX: number;
  offsetY: number;
}

function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return `hsl(${h}, 65%, 55%)`;
}

export function BoardCanvas({ campaignId, userId, role, onOpenSheet, onContextMenu }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));

  const cam = useRef<Camera>({ scale: 1, offsetX: 60, offsetY: 60 });
  const mapImg = useRef<HTMLImageElement | null>(null);
  const pan = useRef({ active: false, lastX: 0, lastY: 0 });
  const spaceHeld = useRef(false);
  const drag = useRef<{ tokenId: string; worldX: number; worldY: number } | null>(null);
  const fogPainting = useRef(false);

  // Lazy rendering: só redesenha quando algo muda (economiza CPU/bateria).
  const dirty = useRef(true);
  const markDirty = () => {
    dirty.current = true;
  };

  const throttledMove = useRef(
    throttle((tokenId: string, x: number, y: number) => emitMoveToken(campaignId, tokenId, x, y), 20),
  );
  const throttledFog = useRef(
    throttle((revealed: FogReveal[]) => emitUpdateFog(campaignId, revealed), 20),
  );

  const screenToWorld = (sx: number, sy: number) => {
    const c = cam.current;
    return { x: (sx - c.offsetX) / c.scale, y: (sy - c.offsetY) / c.scale };
  };
  const worldToScreen = (wx: number, wy: number) => {
    const c = cam.current;
    return { x: wx * c.scale + c.offsetX, y: wy * c.scale + c.offsetY };
  };

  useEffect(() => {
    let raf = 0;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const fog = fogCanvasRef.current;
    const fogCtx = fog.getContext('2d')!;

    // Carrega a imagem do mapa quando a URL muda (marcando dirty).
    function applyMap(url: string | null) {
      if (!url) {
        mapImg.current = null;
        dirty.current = true;
        return;
      }
      if (mapImg.current?.dataset?.url === url) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.dataset.url = url;
      img.onload = () => {
        mapImg.current = img;
        dirty.current = true;
      };
      img.src = url;
    }
    applyMap(useBoardStore.getState().mapUrl);

    // Redesenha sempre que o estado do tabuleiro muda (tokens, grid, fog, hp, mapa)
    // — inclusive por eventos vindos de outros jogadores via WebSocket.
    const unsubStore = useBoardStore.subscribe((s) => {
      dirty.current = true;
      applyMap(s.mapUrl);
    });

    function resize() {
      const w = wrapRef.current?.clientWidth ?? 800;
      const h = wrapRef.current?.clientHeight ?? 600;
      canvas.width = w;
      canvas.height = h;
      fog.width = w;
      fog.height = h;
      markDirty();
    }
    resize();
    const ro = new ResizeObserver(resize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    function draw() {
      const W = canvas.width;
      const H = canvas.height;
      const c = cam.current;
      const { grid, tokens, fogOfWarRevealed, hpBars } = useBoardStore.getState();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0a0a0b';
      ctx.fillRect(0, 0, W, H);

      ctx.setTransform(c.scale, 0, 0, c.scale, c.offsetX, c.offsetY);
      if (mapImg.current) ctx.drawImage(mapImg.current, 0, 0);

      if (grid.enabled && grid.size > 0) {
        const tl = screenToWorld(0, 0);
        const br = screenToWorld(W, H);
        const startX = Math.floor(tl.x / grid.size) * grid.size;
        const startY = Math.floor(tl.y / grid.size) * grid.size;
        ctx.lineWidth = 1 / c.scale;
        ctx.strokeStyle = grid.color;
        ctx.beginPath();
        for (let x = startX; x <= br.x; x += grid.size) {
          ctx.moveTo(x, tl.y);
          ctx.lineTo(x, br.y);
        }
        for (let y = startY; y <= br.y; y += grid.size) {
          ctx.moveTo(tl.x, y);
          ctx.lineTo(br.x, y);
        }
        ctx.stroke();
      }

      for (const t of tokens) {
        const size = (t.size ?? 1) * grid.size;
        let px = t.x * grid.size;
        let py = t.y * grid.size;
        if (drag.current && drag.current.tokenId === t.id) {
          px = drag.current.worldX;
          py = drag.current.worldY;
        }
        const cx = px + size / 2;
        const cy = py + size / 2;
        ctx.beginPath();
        ctx.fillStyle = colorFor(t.ownerId);
        ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2 / c.scale;
        ctx.strokeStyle = '#0008';
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(10, size * 0.22)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.name.slice(0, 10), cx, cy);

        const hp = t.characterSheetId ? hpBars[t.characterSheetId] : undefined;
        if (hp && hp.max > 0) {
          const ratio = Math.max(0, Math.min(1, hp.current / hp.max));
          const barW = size * 0.84;
          const barH = Math.max(4, size * 0.1);
          const barX = cx - barW / 2;
          const barY = py - barH - 4 / c.scale;
          ctx.fillStyle = '#000a';
          ctx.fillRect(barX, barY, barW, barH);
          ctx.fillStyle = ratio > 0.3 ? '#34d058' : '#e0455a';
          ctx.fillRect(barX, barY, barW * ratio, barH);
        }
      }

      // Névoa (coordenadas de tela).
      fogCtx.setTransform(1, 0, 0, 1, 0, 0);
      fogCtx.clearRect(0, 0, W, H);
      fogCtx.fillStyle = '#000';
      fogCtx.fillRect(0, 0, W, H);
      fogCtx.globalCompositeOperation = 'destination-out';
      for (const rev of fogOfWarRevealed) {
        const s = worldToScreen(rev.x, rev.y);
        fogCtx.beginPath();
        fogCtx.arc(s.x, s.y, rev.r * c.scale, 0, Math.PI * 2);
        fogCtx.fill();
      }
      fogCtx.globalCompositeOperation = 'source-over';

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = role === 'GM' ? 0.4 : 1;
      ctx.drawImage(fog, 0, 0);
      ctx.globalAlpha = 1;

      if (import.meta.env.DEV) {
        (window as unknown as { __canvasDraws?: number }).__canvasDraws =
          ((window as unknown as { __canvasDraws?: number }).__canvasDraws ?? 0) + 1;
      }
    }

    function frame() {
      if (dirty.current) {
        draw();
        dirty.current = false;
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      unsubStore();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  function tokenAt(worldX: number, worldY: number): Token | null {
    const { tokens, grid } = useBoardStore.getState();
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i];
      const size = (t.size ?? 1) * grid.size;
      const px = t.x * grid.size;
      const py = t.y * grid.size;
      if (worldX >= px && worldX <= px + size && worldY >= py && worldY <= py + size) return t;
    }
    return null;
  }

  function localXY(e: React.MouseEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  }

  function onMouseDown(e: React.MouseEvent) {
    const { sx, sy } = localXY(e);
    const world = screenToWorld(sx, sy);
    const tool = useToolStore.getState().tool;

    if (e.button === 1 || (e.button === 0 && spaceHeld.current)) {
      pan.current = { active: true, lastX: sx, lastY: sy };
      return;
    }
    if (e.button === 0 && tool === 'fog' && role === 'GM') {
      fogPainting.current = true;
      paintFog(world.x, world.y);
      return;
    }
    if (e.button === 0 && tool === 'select') {
      const t = tokenAt(world.x, world.y);
      if (t && (role === 'GM' || t.ownerId === userId)) {
        const size = (t.size ?? 1) * useBoardStore.getState().grid.size;
        drag.current = { tokenId: t.id, worldX: t.x * useBoardStore.getState().grid.size, worldY: t.y * useBoardStore.getState().grid.size };
        void size;
      }
    }
  }

  function onMouseMove(e: React.MouseEvent) {
    const { sx, sy } = localXY(e);
    if (pan.current.active) {
      cam.current.offsetX += sx - pan.current.lastX;
      cam.current.offsetY += sy - pan.current.lastY;
      pan.current.lastX = sx;
      pan.current.lastY = sy;
      markDirty();
      return;
    }
    const world = screenToWorld(sx, sy);
    if (fogPainting.current) {
      paintFog(world.x, world.y);
      return;
    }
    if (drag.current) {
      const size = useBoardStore.getState().grid.size;
      drag.current.worldX = world.x - size / 2;
      drag.current.worldY = world.y - size / 2;
      const cell = snapToCell(drag.current.worldX, drag.current.worldY, size);
      throttledMove.current(drag.current.tokenId, cell.x, cell.y);
      markDirty();
    }
  }

  function onMouseUp() {
    if (pan.current.active) {
      pan.current.active = false;
      return;
    }
    if (fogPainting.current) {
      fogPainting.current = false;
      emitUpdateFog(campaignId, useBoardStore.getState().fogOfWarRevealed);
      return;
    }
    if (drag.current) {
      const grid = useBoardStore.getState().grid;
      const cell = snapToCell(drag.current.worldX, drag.current.worldY, grid.size);
      useBoardStore.getState().upsertTokenPosition(drag.current.tokenId, cell.x, cell.y);
      emitMoveToken(campaignId, drag.current.tokenId, cell.x, cell.y);
      drag.current = null;
      markDirty();
    }
  }

  function onDoubleClick(e: React.MouseEvent) {
    const { sx, sy } = localXY(e);
    const world = screenToWorld(sx, sy);
    const t = tokenAt(world.x, world.y);
    if (t?.characterSheetId) onOpenSheet(t.characterSheetId);
  }

  function onCtxMenu(e: React.MouseEvent) {
    e.preventDefault();
    const { sx, sy } = localXY(e);
    const world = screenToWorld(sx, sy);
    onContextMenu({ x: e.clientX, y: e.clientY, token: tokenAt(world.x, world.y) });
  }

  function paintFog(wx: number, wy: number) {
    const brush = useToolStore.getState().brushRadius;
    const current = useBoardStore.getState().fogOfWarRevealed;
    const next = [...current, { x: wx, y: wy, r: brush }];
    useBoardStore.getState().setFog(next);
    throttledFog.current(next);
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = screenToWorld(sx, sy);
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      cam.current.scale = Math.min(4, Math.max(0.2, cam.current.scale * factor));
      const after = screenToWorld(sx, sy);
      cam.current.offsetX += (after.x - before.x) * cam.current.scale;
      cam.current.offsetY += (after.y - before.y) * cam.current.scale;
      markDirty();
    }
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeld.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeld.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const tool = useToolStore((s) => s.tool);
  const cursor = tool === 'fog' && role === 'GM' ? 'cell' : 'grab';

  return (
    <div className="relative min-w-0 flex-1 overflow-hidden bg-zinc-950" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block"
        style={{ cursor }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onDoubleClick={onDoubleClick}
        onContextMenu={onCtxMenu}
      />
      <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-zinc-600">
        scroll = zoom · meio/Espaço+arrastar = pan · arrastar = mover (snap) · 2 cliques = ficha · botão direito = menu
      </div>
    </div>
  );
}
