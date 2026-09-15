import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { AppShell } from '@/components/layout/AppShell';
import type { DashboardTab } from '@/components/layout/nav';
import { FinanceiroPanel } from './FinanceiroPanel';
import { CampanhasPanel } from './CampanhasPanel';
import { FichasPanel } from './FichasPanel';
import { BestiaryPanel } from './BestiaryPanel';
import type { Campaign } from '../types';

export function Dashboard({ onEnterCampaign }: { onEnterCampaign: (c: Campaign) => void }) {
  const user = useAuthStore((s) => s.user)!;
  const logout = useAuthStore((s) => s.logout);
  const [tab, setTab] = useState<DashboardTab>('campanhas');
  const [managing, setManaging] = useState<Campaign | null>(null);

  function changeTab(next: DashboardTab) {
    setManaging(null);
    setTab(next);
  }

  return (
    <AppShell tab={tab} onTab={changeTab} user={user} onLogout={logout}>
      {tab === 'financeiro' && <FinanceiroPanel />}
      {tab === 'campanhas' &&
        (managing ? (
          <BestiaryPanel campaign={managing} onBack={() => setManaging(null)} />
        ) : (
          <CampanhasPanel onEnter={onEnterCampaign} onManage={setManaging} />
        ))}
      {tab === 'fichas' && <FichasPanel />}
    </AppShell>
  );
}
