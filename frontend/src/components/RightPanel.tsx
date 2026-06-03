import { useEffect, useState } from 'react';
import { ChatPanel } from './ChatPanel';
import { listCampaignSheets } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useBoardStore } from '../store/useBoardStore';
import type { Campaign, CharacterSheet } from '../types';

type Tab = 'chat' | 'sheets';

export function RightPanel({
  campaign,
  onOpenSheet,
}: {
  campaign: Campaign;
  onOpenSheet: (sheetId: string) => void;
}) {
  const token = useAuthStore((s) => s.token)!;
  const tokens = useBoardStore((s) => s.tokens); // recarrega lista quando tokens mudam
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<Tab>('chat');
  const [sheets, setSheets] = useState<CharacterSheet[]>([]);

  useEffect(() => {
    if (tab !== 'sheets') return;
    listCampaignSheets(token, campaign.id)
      .then((r) => setSheets(r.sheets))
      .catch(() => setSheets([]));
  }, [tab, token, campaign.id, tokens.length]);

  if (collapsed) {
    return (
      <button
        className="btn btn-ghost m-2 self-start"
        onClick={() => setCollapsed(false)}
        title="Expandir painel"
      >
        ◀
      </button>
    );
  }

  return (
    <aside className="panel w-80 shrink-0 border-l">
      <div className="flex items-center gap-1 border-b border-zinc-800 p-2">
        <button
          className={`btn flex-1 ${tab === 'chat' ? '' : 'btn-ghost'}`}
          onClick={() => setTab('chat')}
        >
          Chat
        </button>
        <button
          className={`btn flex-1 ${tab === 'sheets' ? '' : 'btn-ghost'}`}
          onClick={() => setTab('sheets')}
        >
          Fichas
        </button>
        <button className="btn btn-ghost" onClick={() => setCollapsed(true)} title="Recolher">
          ▶
        </button>
      </div>

      <div className="min-h-0 flex-1">
        {tab === 'chat' ? (
          <ChatPanel campaignId={campaign.id} />
        ) : (
          <div className="flex flex-col gap-2 p-2 text-sm">
            {sheets.length === 0 && <div className="text-xs text-zinc-600">Nenhuma ficha visível.</div>}
            {sheets.map((s) => (
              <button key={s._id} className="btn btn-ghost justify-between" onClick={() => onOpenSheet(s._id)}>
                <span>{s.name}</span>
                <span className="tag">HP {s.derivedStats.hp.current}/{s.derivedStats.hp.max}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
