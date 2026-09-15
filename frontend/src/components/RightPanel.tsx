import { useEffect, useState } from 'react';
import { CaretLeft, CaretRight, ChatCircleDots, Scroll, Sparkle } from '@phosphor-icons/react';
import { ChatPanel } from './ChatPanel';
import { listCampaignSheets } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useBoardStore } from '../store/useBoardStore';
import { CharacterWizardModal } from './CharacterWizardModal';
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
  const tokens = useBoardStore((s) => s.tokens);
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<Tab>('chat');
  const [sheets, setSheets] = useState<CharacterSheet[]>([]);
  const [showWizard, setShowWizard] = useState(false);

  useEffect(() => {
    if (tab !== 'sheets') return;
    listCampaignSheets(token, campaign.id)
      .then((r) => setSheets(r.sheets))
      .catch(() => setSheets([]));
  }, [tab, token, campaign.id, tokens.length]);

  if (collapsed) {
    return (
      <button
        className="btn btn-ghost m-2 inline-flex items-center justify-center gap-1.5 self-start text-[#A98BFF]"
        onClick={() => setCollapsed(false)}
        title="Expandir painel de Chat / Fichas"
      >
        <CaretLeft size={16} /> Chat e fichas
      </button>
    );
  }

  return (
    <aside className="panel w-80 shrink-0 border-l border-white/[0.07] bg-[#060C14] backdrop-blur-lg shadow-2xl">
      {/* Abas */}
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] p-2">
        <div className="flex flex-1 gap-1">
          <button
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              tab === 'chat'
                ? 'bg-[#A98BFF]/15 text-[#A98BFF] border border-[#A98BFF]/30 shadow-sm'
                : 'text-[#B4BECC] hover:text-white hover:bg-white/[0.04]'
            }`}
            onClick={() => setTab('chat')}
          >
            <ChatCircleDots size={16} /> Chat
          </button>
          <button
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              tab === 'sheets'
                ? 'bg-[#A98BFF]/15 text-[#A98BFF] border border-[#A98BFF]/30 shadow-sm'
                : 'text-[#B4BECC] hover:text-white hover:bg-white/[0.04]'
            }`}
            onClick={() => setTab('sheets')}
          >
            <Scroll size={16} /> Fichas
          </button>
        </div>
        <button
          className="ml-2 text-xs text-[#7C8899] hover:text-[#A98BFF] transition-colors p-1"
          onClick={() => setCollapsed(true)}
          title="Recolher Painel"
        >
          <CaretRight size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'chat' ? (
          <ChatPanel campaignId={campaign.id} />
        ) : (
          <div className="flex flex-col gap-2 p-3 text-sm">
            <div className="flex justify-between items-center mb-1">
              <h4 className="text-xs font-medium text-[#7C8899]">
                Fichas da campanha (<span className="font-num">{sheets.length}</span>)
              </h4>
              <button
                onClick={() => setShowWizard(true)}
                className="btn btn-accent text-[11px] px-2.5 py-1"
              >
                <Sparkle size={14} /> Assistente D&D
              </button>
            </div>

            {sheets.length === 0 && (
              <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-4 text-center text-xs text-[#7C8899] italic">
                Nenhuma ficha encontrada nesta mesa.
              </div>
            )}
            {sheets.map((s) => (
              <button
                key={s._id}
                className="group flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.028] p-3 text-left transition-all hover:border-[#A98BFF]/30 hover:bg-white/[0.05] shadow-md"
                onClick={() => onOpenSheet(s._id)}
              >
                <div>
                  <span className="font-semibold text-[#E8EDF6] group-hover:text-[#A98BFF] transition-colors">
                    {s.name}
                  </span>
                  <span className="block text-[10px] text-[#7C8899] font-mono">
                    {s.system || 'D&D 5e'}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="tag bg-red-950/60 border-red-500/40 text-red-300 font-num text-[10px]">
                    PV {s.derivedStats.hp.current}/{s.derivedStats.hp.max}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {showWizard && (
        <CharacterWizardModal
          campaignId={campaign.id}
          onClose={() => setShowWizard(false)}
          onCreated={(sheetId) => {
            onOpenSheet(sheetId);
          }}
        />
      )}
    </aside>
  );
}


