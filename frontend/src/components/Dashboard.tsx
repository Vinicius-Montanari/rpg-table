import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { FinanceiroPanel } from './FinanceiroPanel';
import { CampanhasPanel } from './CampanhasPanel';
import { FichasPanel } from './FichasPanel';
import { BestiaryPanel } from './BestiaryPanel';
import type { Campaign } from '../types';

type Tab = 'financeiro' | 'fichas' | 'campanhas';

const NAV: { key: Tab; label: string; icon: string }[] = [
  { key: 'campanhas', label: 'Campanhas', icon: '🗺️' },
  { key: 'fichas', label: 'Fichas & Tomos', icon: '📜' },
  { key: 'financeiro', label: 'Planos & Tesouros', icon: '💎' },
];

export function Dashboard({ onEnterCampaign }: { onEnterCampaign: (c: Campaign) => void }) {
  const user = useAuthStore((s) => s.user)!;
  const logout = useAuthStore((s) => s.logout);
  const [tab, setTab] = useState<Tab>('campanhas');
  const [managing, setManaging] = useState<Campaign | null>(null);

  return (
    <div className="flex h-full bg-[#08090c] text-zinc-200">
      {/* Sidebar Dark Fantasy */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-amber-500/15 bg-gradient-to-b from-[#0e1017] via-[#0b0c10] to-[#0e1017] shadow-xl">
        <div className="flex items-center gap-3 border-b border-amber-500/15 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 shadow-sm shadow-amber-500/20">
            <span className="text-xl">🎲</span>
          </div>
          <div>
            <h1 className="font-fantasy text-lg font-bold tracking-wide text-gold-gradient">
              VTT DARK
            </h1>
            <span className="text-[10px] font-mono text-zinc-500 block -mt-1">Virtual Tabletop 3D</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {NAV.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                tab === item.key
                  ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/10 text-amber-300 border border-amber-500/30 shadow-md shadow-amber-500/10 glow-gold'
                  : 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200'
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span className="font-fantasy text-xs tracking-wide">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-amber-500/15 p-4 text-xs bg-zinc-950/60">
          <div className="mb-2.5 flex items-center gap-2 rounded-lg bg-zinc-900/80 p-2 border border-zinc-800">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 font-bold text-amber-300">
              {user.name.charAt(0).toUpperCase()}
            </span>
            <div className="truncate">
              <span className="block font-semibold text-zinc-200 truncate">{user.name}</span>
              <span className="block text-[10px] text-zinc-500 truncate">{user.email}</span>
            </div>
          </div>
          <button className="btn btn-ghost w-full text-xs text-zinc-400 hover:text-red-400" onClick={logout}>
            🚪 Sair da conta
          </button>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="min-w-0 flex-1 overflow-auto p-8 bg-gradient-to-br from-[#08090c] via-[#0d0f17] to-[#08090c]">
        {tab === 'financeiro' && <FinanceiroPanel />}
        {tab === 'campanhas' &&
          (managing ? (
            <BestiaryPanel campaign={managing} onBack={() => setManaging(null)} />
          ) : (
            <CampanhasPanel onEnter={onEnterCampaign} onManage={setManaging} />
          ))}
        {tab === 'fichas' && <FichasPanel />}
      </main>
    </div>
  );
}

