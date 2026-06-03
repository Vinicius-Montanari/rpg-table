import type { Campaign } from '../types';

export function TopBar({ campaign, onLeave }: { campaign: Campaign; onLeave: () => void }) {
  const isGm = campaign.role === 'GM';
  return (
    <header className="flex items-center gap-3 border-b border-zinc-800 bg-zinc-900 px-4 py-2">
      <span className="text-lg">🎲</span>
      <strong className="text-zinc-100">{campaign.name}</strong>
      <span className={`tag ${isGm ? 'tag-gm' : ''}`}>{campaign.role}</span>
      <span className="tag">convite: {campaign.invite_code}</span>
      <div className="flex-1" />
      <button className="btn btn-ghost" onClick={onLeave}>
        Sair da mesa
      </button>
    </header>
  );
}
