import { useState } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { BoardView } from './components/BoardView';
import type { Campaign } from './types';

export function App() {
  const token = useAuthStore((s) => s.token);
  const [campaign, setCampaign] = useState<Campaign | null>(null);

  if (!token) return <Login />;
  if (campaign) return <BoardView campaign={campaign} onLeave={() => setCampaign(null)} />;
  return <Dashboard onEnterCampaign={setCampaign} />;
}
