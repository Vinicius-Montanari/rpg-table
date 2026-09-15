import { useEffect, useRef } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { useMesaStore, PING_MS } from '../store/useMesaStore';
import { useToolStore } from '../store/useToolStore';
import { snapToCell, type Cell } from '../board/grid';
import { cellDistance, formatMeters } from '../board/measure';
import { emitMapPing, emitMoveToken, emitUpdateFog } from '../realtime/socket';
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
  return `hsl(${h}, 55%, 68%)`;
}

export function BoardCanvas({ campaignId, userId, role, onOpenSheet, onContextMenu }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));

  const cam = useRef<Camera>({ scale: 1, offsetX: 60, offsetY: 60 });
  const mapImg = useRef<HTMLImageElement | null>(null);
  const pan = useRef({ active: false, lastX: 0, lastY: 0 });
  const spaceHeld = useRef(false);
  const drag = useRef<{ tokenId: string; worldX: number; worldY: number; startX: number; startY: number; moved: boolean } | null>(null);
  const fogPainting = useRef(false);
  const measure = useRef<{ a: Cell; b: Cell; dragging: boolean } | null>(null);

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

  const cellAt = (wx: number, wy: number): Cell => {
    const size = useBoardStore.getState().grid.size;
    return { x: Math.floor(wx / size), y: Math.floor(wy / size) };
  };

  const publishCenter = useRef(
    throttle(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const c = screenToWorld(canvas.width / 2, canvas.height / 2);
      const cell = cellAt(c.x, c.y);
      useMesaStore.getState().setViewCenter(cell.x, cell.y);
    }, 150),
  );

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
    const unsubMesa = useMesaStore.subscribe((s, prev) => {
      if (s.focus && s.focus !== prev.focus) {
        const size = useBoardStore.getState().grid.size;
        const c = cam.current;
        const wx = s.focus.x * size + size / 2;
        const wy = s.focus.y * size + size / 2;
        c.offsetX = canvas.width / 2 - wx * c.scale;
        c.offsetY = canvas.height / 2 - wy * c.scale;
        s.addPing(wx, wy, true);
        publishCenter.current();
      }
      if (s.pings !== prev.pings) dirty.current = true;
      if (s.selectedTokenId !== prev.selectedTokenId) dirty.current = true;
    });
    // Trocar de ferramenta apaga a medida na tela.
    const unsubTool = useToolStore.subscribe((s, prev) => {
      if (s.tool !== prev.tool && measure.current) {
        measure.current = null;
        dirty.current = true;
      }
    });

    function resize() {
      const w = wrapRef.current?.clientWidth ?? 800;
      const h = wrapRef.current?.clientHeight ?? 600;
      canvas.width = w;
      canvas.height = h;
      fog.width = w;
      fog.height = h;
      markDirty();
      publishCenter.current();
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

      const combat = useBoardStore.getState().combat;
      const selectedId = useMesaStore.getState().selectedTokenId;
      for (const t of tokens) {
        const size = (t.size ?? 1) * grid.size;
        let px = t.x * grid.size;
        let py = t.y * grid.size;
        if (drag.current?.moved && drag.current.tokenId === t.id) {
          px = drag.current.worldX;
          py = drag.current.worldY;
        }
        const cx = px + size / 2;
        const cy = py + size / 2;
        const radius = size * 0.42;

        ctx.save();
        if (t.hidden) ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.fillStyle = colorFor(t.ownerId);
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2 / c.scale;
        ctx.strokeStyle = '#0008';
        ctx.stroke();
        ctx.fillStyle = '#0b0f16';
        ctx.font = `600 ${Math.max(10, size * 0.22)}px Poppins, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.name.slice(0, 10), cx, cy);

        const live = t.characterSheetId ? hpBars[t.characterSheetId] : undefined;
        if (live?.hpPercent != null) {
          const ratio = Math.max(0, Math.min(1, live.hpPercent / 100));
          const barW = size * 0.84;
          const barH = Math.max(4, size * 0.1);
          const barX = cx - barW / 2;
          const barY = py - barH - 4 / c.scale;
          ctx.fillStyle = '#000a';
          ctx.fillRect(barX, barY, barW, barH);
          ctx.fillStyle = ratio > 0.5 ? '#34D399' : ratio > 0.25 ? '#FBBF24' : '#F87171';
          ctx.fillRect(barX, barY, barW * ratio, barH);
        }
        ctx.restore();

        const ring = (extra: number, stroke: string, width: number, dash: number[] = [], glow = false) => {
          ctx.save();
          if (glow) {
            ctx.shadowColor = 'rgba(169, 139, 255, 0.9)';
            ctx.shadowBlur = 16;
          }
          ctx.setLineDash(dash.map((d) => d / c.scale));
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width / c.scale;
          ctx.beginPath();
          ctx.arc(cx, cy, radius + extra / c.scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        };
        if (t.hidden) ring(4, 'rgba(232, 237, 246, 0.7)', 1.5, [4, 4]);
        if (combat?.activeTokenId === t.id) ring(6, '#A98BFF', 3, [], true);
        if (selectedId === t.id) ring(10, '#E8EDF6', 1.5, [6, 4]);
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

      // Medida (célula a célula, diagonal vale 1).
      if (measure.current) {
        const { a, b } = measure.current;
        const size = grid.size;
        const pa = worldToScreen(a.x * size + size / 2, a.y * size + size / 2);
        const pb = worldToScreen(b.x * size + size / 2, b.y * size + size / 2);
        ctx.save();
        ctx.strokeStyle = '#E8EDF6';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const p of [pa, pb]) {
          ctx.fillStyle = '#E8EDF6';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        const label = formatMeters(cellDistance(a, b));
        ctx.font = '600 12px Poppins, system-ui, sans-serif';
        const w = ctx.measureText(label).width + 16;
        ctx.fillStyle = 'rgba(6, 11, 19, 0.9)';
        ctx.beginPath();
        ctx.roundRect(pb.x + 10, pb.y - 26, w, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#E8EDF6';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pb.x + 18, pb.y - 15);
        ctx.restore();
      }

      // Sinais de "apontar": dois anéis que se expandem por PING_MS.
      const now = performance.now();
      for (const ping of useMesaStore.getState().pings) {
        const k = (now - ping.at) / PING_MS;
        if (k < 0 || k >= 1) continue;
        const s = worldToScreen(ping.x, ping.y);
        for (let j = 0; j < 2; j++) {
          const kk = (k * 1.4 + j * 0.3) % 1;
          ctx.strokeStyle = `rgba(169, 139, 255, ${(1 - kk) * 0.9})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 8 + kk * 46, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (import.meta.env.DEV) {
        (window as unknown as { __canvasDraws?: number }).__canvasDraws =
          ((window as unknown as { __canvasDraws?: number }).__canvasDraws ?? 0) + 1;
      }
    }

    function frame() {
      const { pings, prunePings } = useMesaStore.getState();
      if (pings.length) {
        prunePings(performance.now());
        dirty.current = true;
      }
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
      unsubMesa();
      unsubTool();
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
    if (e.button === 0 && tool !== 'measure') measure.current = null;
    if (e.button === 0 && tool === 'measure') {
      const cell = cellAt(world.x, world.y);
      measure.current = { a: cell, b: cell, dragging: true };
      markDirty();
      return;
    }
    if (e.button === 0 && tool === 'ping') {
      useMesaStore.getState().addPing(world.x, world.y, true);
      emitMapPing(campaignId, world.x, world.y);
      return;
    }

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
      if (!t) {
        if (role === 'GM') useMesaStore.getState().selectToken(null);
        return;
      }
      if (role === 'GM' || t.ownerId === userId) {
        const g = useBoardStore.getState().grid.size;
        drag.current = { tokenId: t.id, worldX: t.x * g, worldY: t.y * g, startX: sx, startY: sy, moved: false };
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
      publishCenter.current();
      return;
    }
    const world = screenToWorld(sx, sy);
    if (measure.current?.dragging) {
      measure.current.b = cellAt(world.x, world.y);
      markDirty();
      return;
    }
    if (fogPainting.current) {
      paintFog(world.x, world.y);
      return;
    }
    if (drag.current) {
      if (!drag.current.moved && Math.hypot(sx - drag.current.startX, sy - drag.current.startY) <= 4) return;
      drag.current.moved = true;
      const size = useBoardStore.getState().grid.size;
      drag.current.worldX = world.x - size / 2;
      drag.current.worldY = world.y - size / 2;
      const cell = snapToCell(drag.current.worldX, drag.current.worldY, size);
      throttledMove.current(drag.current.tokenId, cell.x, cell.y);
      markDirty();
    }
  }

  function onMouseUp() {
    if (measure.current?.dragging) {
      measure.current.dragging = false;
      return;
    }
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
      if (!drag.current.moved) {
        // Clique sem arrastar: o mestre seleciona o token (a barra passa a mostrar as ações dele).
        if (role === 'GM') useMesaStore.getState().selectToken(drag.current.tokenId);
        drag.current = null;
        markDirty();
        return;
      }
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
      publishCenter.current();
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
  const cursor = tool === 'fog' && role === 'GM' ? 'cell' : tool === 'measure' || tool === 'ping' ? 'crosshair' : 'grab';

  return (
    <div className="absolute inset-0 overflow-hidden bg-background" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        aria-label="Mapa da mesa. Role para dar zoom; arraste com o botão do meio, ou com Espaço pressionado, para mover a vista."
        className="absolute inset-0 block"
        style={{ cursor }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onDoubleClick={onDoubleClick}
        onContextMenu={onCtxMenu}
      />
    </div>
  );
}
