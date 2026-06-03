import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { connectToCampaign, disconnect, emitRemoveToken } from '../realtime/socket';
import { TopBar } from './TopBar';
import { LeftPanel } from './LeftPanel';
import { RightPanel } from './RightPanel';
import { BoardCanvas } from './BoardCanvas';
import { SheetBuilder } from './SheetBuilder';
import { ContextMenu, type MenuItem } from './ContextMenu';
import type { Campaign, Token } from '../types';

interface MenuState {
  x: number;
  y: number;
  token: Token | null;
}

export function BoardView({ campaign, onLeave }: { campaign: Campaign; onLeave: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const user = useAuthStore((s) => s.user)!;
  const [openSheetId, setOpenSheetId] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);

  useEffect(() => {
    connectToCampaign(token, campaign.id);
    return () => disconnect();
  }, [token, campaign.id]);

  const isGm = campaign.role === 'GM';

  function buildMenuItems(m: MenuState): MenuItem[] {
    const items: MenuItem[] = [];
    if (m.token) {
      if (m.token.characterSheetId) {
        const sheetId = m.token.characterSheetId;
        items.push({ label: 'Abrir ficha', onClick: () => setOpenSheetId(sheetId) });
      }
      if (isGm) {
        const tokenId = m.token.id;
        items.push({ label: 'Remover token', danger: true, onClick: () => emitRemoveToken(campaign.id, tokenId) });
      }
    }
    return items;
  }

  return (
    <div className="flex h-full flex-col bg-zinc-950 text-zinc-200">
      <TopBar campaign={campaign} onLeave={onLeave} />
      <div className="flex min-h-0 flex-1">
        <LeftPanel campaign={campaign} userId={user.id} />
        <BoardCanvas
          campaignId={campaign.id}
          userId={user.id}
          role={campaign.role}
          onOpenSheet={setOpenSheetId}
          onContextMenu={(p) => setMenu(p)}
        />
        <RightPanel campaign={campaign} onOpenSheet={setOpenSheetId} />
      </div>

      {openSheetId && (
        <SheetBuilder
          sheetId={openSheetId}
          mode="board"
          campaignId={campaign.id}
          onClose={() => setOpenSheetId(null)}
        />
      )}

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} items={buildMenuItems(menu)} onClose={() => setMenu(null)} />
      )}
    </div>
  );
}
