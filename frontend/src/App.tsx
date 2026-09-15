import { useState, type ReactNode } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { BoardView } from './components/BoardView';
import { DialogHost } from '@/components/ui/dialog-host';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { Campaign } from './types';

export function App() {
  const token = useAuthStore((s) => s.token);
  const [campaign, setCampaign] = useState<Campaign | null>(null);

  let screen: ReactNode;
  if (!token) screen = <Login />;
  else if (campaign) screen = <BoardView campaign={campaign} onLeave={() => setCampaign(null)} />;
  else screen = <Dashboard onEnterCampaign={setCampaign} />;

  return (
    <TooltipProvider delayDuration={200}>
      {screen}
      <DialogHost />
      <Toaster position="bottom-right" />
    </TooltipProvider>
  );
}
