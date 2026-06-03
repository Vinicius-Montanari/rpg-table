import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { FinanceiroPanel } from './FinanceiroPanel';
import { CampanhasPanel } from './CampanhasPanel';
import type { Campaign } from '../types';

type Tab = 'financeiro' | 'fichas' | 'campanhas';

const NAV: { key: Tab; label: string; icon: string }[] = [
  { key: 'campanhas', label: 'Campanhas', icon: '🗺️' },
  { key: 'fichas', label: 'Fichas', icon: '📜' },
  { key: 'financeiro', label: 'Financeiro', icon: '💰' },
];

export function Dashboard({ onEnterCampaign }: { onEnterCampaign: (c: Campaign) => void }) {
  const user = useAuthStore((s) => s.user)!;
  const logout = useAuthStore((s) => s.logout);
  const [tab, setTab] = useState<Tab>('campanhas');

  return (
    <div className="flex h-full bg-zinc-950 text-zinc-200">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900">
        <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-4">
          <span className="text-xl">🎲</span>
          <strong className="text-zinc-100">VTT</strong>
        </div>

        <nav className="flex-1 p-2">
          {NAV.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-200 ${
                tab === item.key ? 'bg-violet-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-zinc-800 p-3 text-sm">
          <div className="mb-2 truncate text-zinc-400">👤 {user.name}</div>
          <button className="btn btn-ghost w-full" onClick={logout}>
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <main className="min-w-0 flex-1 overflow-auto p-8">
        {tab === 'financeiro' && <FinanceiroPanel />}
        {tab === 'campanhas' && (
          <CampanhasPanel onEnter={onEnterCampaign} onManage={() => setTab('campanhas')} />
        )}
        {tab === 'fichas' && (
          <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
            <div className="text-4xl">📜</div>
            <p className="mt-3">Biblioteca de fichas — em breve (Etapa 2).</p>
          </div>
        )}
      </main>
    </div>
  );
}
