import { useEffect, useState } from 'react';
import { Eye, EyeSlash, Scroll, Trash } from '@phosphor-icons/react';
import { useAuthStore } from '../store/useAuthStore';
import { useMesaStore } from '../store/useMesaStore';
import { connectToCampaign, disconnect, emitRemoveToken, emitSetTokenHidden } from '../realtime/socket';
import { BoardCanvas } from './BoardCanvas';
import { TokenMenu, type TokenMenuItem } from './board/TokenMenu';
import { ActionBar } from './board/ActionBar';
import { BestiaryDrawer } from './board/BestiaryDrawer';
import { CampaignSettingsDialog } from './board/CampaignSettingsDialog';
import { ChatDrawer } from './board/ChatDrawer';
import { DocRail } from './board/DocRail';
import { GmActionBar } from './board/GmActionBar';
import { InitiativeTracker } from './board/InitiativeTracker';
import { NotesDrawer } from './board/NotesDrawer';
import { PartyPanel } from './board/PartyPanel';
import { PresencePill } from './board/PresencePill';
import { RollToasts } from './board/RollToasts';
import { SessionPill } from './board/SessionPill';
import { SheetDrawer } from './board/SheetDrawer';
import { SheetsDrawer } from './board/SheetsDrawer';
import { ToolRail } from './board/ToolRail';
import { useParty } from './board/useParty';
import { useOwnHotbar } from './board/useOwnHotbar';
import { useGmHotbar } from './board/useGmHotbar';
import { toast } from '@/components/ui/sonner';
import type { Campaign, Token } from '../types';

interface MenuState {
  x: number;
  y: number;
  token: Token | null;
}

export function BoardView({ campaign, onLeave }: { campaign: Campaign; onLeave: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const user = useAuthStore((s) => s.user)!;
  const drawer = useMesaStore((s) => s.drawer);
  const sheetId = useMesaStore((s) => s.sheetId);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState(campaign.settings);
  const { party, reload } = useParty(campaign.id);
  const isGm = campaign.role === 'GM';
  const ownSheet = party.find((p) => p.ownerId === user.id);
  useOwnHotbar(isGm ? null : ownSheet?.sheetId);
  useGmHotbar(campaign.id, isGm);

  useEffect(() => {
    connectToCampaign(token, campaign.id);
    return () => disconnect();
  }, [token, campaign.id]);

  function openSheet(id: string) {
    const mine = party.some((p) => p.sheetId === id && p.ownerId === user.id);
    if (isGm || mine) useMesaStore.getState().openDrawer('sheet', id);
    else toast('Só o dono da ficha e o mestre abrem esta ficha.');
  }

  function buildMenuItems(m: MenuState): TokenMenuItem[] {
    const items: TokenMenuItem[] = [];
    if (m.token?.characterSheetId) {
      const id = m.token.characterSheetId;
      items.push({ label: 'Abrir ficha', icon: <Scroll size={16} />, onSelect: () => openSheet(id) });
    }
    if (m.token && isGm) {
      const target = m.token;
      items.push({
        label: target.hidden ? 'Revelar aos jogadores' : 'Ocultar dos jogadores',
        icon: target.hidden ? <Eye size={16} /> : <EyeSlash size={16} />,
        onSelect: async () => {
          const result = await emitSetTokenHidden(campaign.id, target.id, !target.hidden);
          if (!result.ok) toast.error(result.error ?? 'Não foi possível mudar a visibilidade do token.');
        },
      });
    }
    if (m.token && isGm) {
      const tokenId = m.token.id;
      items.push({ label: 'Remover token', icon: <Trash size={16} />, danger: true, onSelect: () => emitRemoveToken(campaign.id, tokenId) });
    }
    return items;
  }

  return (
    <>
      <div className="flex h-screen items-center justify-center bg-background p-6 text-center lg:hidden">
        <p className="max-w-sm text-sm text-muted-foreground">A mesa precisa de uma tela com pelo menos 1024 px de largura. Aumente a janela ou use um computador.</p>
      </div>

      <div className="relative hidden h-screen overflow-hidden bg-background lg:block">
        <BoardCanvas campaignId={campaign.id} userId={user.id} role={campaign.role} onOpenSheet={openSheet} onContextMenu={(p) => setMenu(p.token ? p : null)} />
        <SessionPill campaign={campaign} onLeave={onLeave} />
        <PresencePill campaign={campaign} onLeave={onLeave} onOpenSettings={isGm ? () => setSettingsOpen(true) : undefined} />
        <InitiativeTracker campaign={campaign} userId={user.id} />

        <div className="pointer-events-none absolute top-[84px] bottom-4 left-4 z-10 flex w-[212px] flex-col gap-3">
          <PartyPanel party={party} isGm={isGm} userId={user.id} />
          <ToolRail campaign={campaign} userId={user.id} onTokenCreated={reload} />
        </div>

        <DocRail campaign={campaign} ownSheet={ownSheet} />
        {drawer === 'sheet' && sheetId && <SheetDrawer key={sheetId} campaign={campaign} sheetId={sheetId} />}
        {drawer === 'chat' && <ChatDrawer campaign={campaign} />}
        {isGm && drawer === 'sheets' && <SheetsDrawer campaign={campaign} />}
        {isGm && drawer === 'bestiary' && <BestiaryDrawer campaign={campaign} userId={user.id} />}
        {isGm && drawer === 'notes' && <NotesDrawer campaign={campaign} />}
        {!isGm && ownSheet && <ActionBar campaign={campaign} member={ownSheet} />}
        {isGm && <GmActionBar campaign={campaign} />}
        <RollToasts />

        {isGm && <CampaignSettingsDialog campaign={campaign} settings={settings} open={settingsOpen} onOpenChange={setSettingsOpen} onSaved={setSettings} />}
        {menu && <TokenMenu key={`${menu.x}-${menu.y}`} x={menu.x} y={menu.y} items={buildMenuItems(menu)} onClose={() => setMenu(null)} />}
      </div>
    </>
  );
}
