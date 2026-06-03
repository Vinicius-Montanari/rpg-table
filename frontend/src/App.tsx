import { useState } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { Login } from './components/Login';
import { CampaignPicker } from './components/CampaignPicker';
import { BoardView } from './components/BoardView';
import type { Campaign } from './types';

export function App() {
  const token = useAuthStore((s) => s.token);
  const [campaign, setCampaign] = useState<Campaign | null>(null);

  if (!token) return <Login />;
  if (!campaign) return <CampaignPicker onPick={setCampaign} />;
  return <BoardView campaign={campaign} onLeave={() => setCampaign(null)} />;
}
