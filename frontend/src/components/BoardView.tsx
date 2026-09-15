import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { connectToCampaign, disconnect, emitRemoveToken } from '../realtime/socket';
import { RightPanel } from './RightPanel';
import { BoardCanvas } from './BoardCanvas';
import { SheetBuilder } from './SheetBuilder';
import { ContextMenu, type MenuItem } from './ContextMenu';
import { PartyPanel } from './board/PartyPanel';
import { PresencePill } from './board/PresencePill';
import { SessionPill } from './board/SessionPill';
import { ToolRail } from './board/ToolRail';
import { useParty } from './board/useParty';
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
  const { party, reload } = useParty(campaign.id);
  const isGm = campaign.role === 'GM';

  useEffect(() => {
    connectToCampaign(token, campaign.id);
    return () => disconnect();
  }, [token, campaign.id]);

  function buildMenuItems(m: MenuState): MenuItem[] {
    const items: MenuItem[] = [];
    if (m.token?.characterSheetId) {
      const sheetId = m.token.characterSheetId;
      items.push({ label: 'Abrir ficha', onClick: () => setOpenSheetId(sheetId) });
    }
    if (m.token && isGm) {
      const tokenId = m.token.id;
      items.push({ label: 'Remover token', danger: true, onClick: () => emitRemoveToken(campaign.id, tokenId) });
    }
    return items;
  }

  return (
    <>
      <div className="flex h-screen items-center justify-center bg-background p-6 text-center lg:hidden">
        <p className="max-w-sm text-sm text-muted-foreground">A mesa precisa de uma tela com pelo menos 1024 px de largura. Aumente a janela ou use um computador.</p>
      </div>

      <div className="relative hidden h-screen overflow-hidden bg-background lg:block">
        <BoardCanvas campaignId={campaign.id} userId={user.id} role={campaign.role} onOpenSheet={setOpenSheetId} onContextMenu={(p) => setMenu(p)} />
        <SessionPill campaign={campaign} onLeave={onLeave} />
        <PresencePill campaign={campaign} onLeave={onLeave} />

        <div className="pointer-events-none absolute top-[84px] bottom-4 left-4 z-10 flex w-[212px] flex-col gap-3">
          <PartyPanel party={party} isGm={isGm} userId={user.id} />
          <ToolRail campaign={campaign} userId={user.id} onTokenCreated={reload} />
        </div>

        <div className="absolute top-[84px] right-4 bottom-4 z-10 flex">
          <RightPanel campaign={campaign} onOpenSheet={setOpenSheetId} />
        </div>

        {openSheetId && <SheetBuilder sheetId={openSheetId} mode="board" campaignId={campaign.id} onClose={() => setOpenSheetId(null)} />}
        {menu && <ContextMenu x={menu.x} y={menu.y} items={buildMenuItems(menu)} onClose={() => setMenu(null)} />}
      </div>
    </>
  );
}
