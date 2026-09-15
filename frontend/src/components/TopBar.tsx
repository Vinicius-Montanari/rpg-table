import { Check, Copy, SignOut, Sword } from '@phosphor-icons/react';
import type { Campaign } from '../types';
import { useState } from 'react';

export function TopBar({ campaign, onLeave }: { campaign: Campaign; onLeave: () => void }) {
  const isGm = campaign.role === 'GM';
  const [copied, setCopied] = useState(false);

  function copyCode() {
    void navigator.clipboard.writeText(campaign.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#050A11] px-5 shadow-lg backdrop-blur-md">
      {/* Título & Identidade da Mesa */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#A98BFF]/30 bg-[#A98BFF]/10 text-[#A98BFF] shadow-sm">
          <Sword size={20} />
        </div>
        <div>
          <h1 className="font-display text-base font-semibold text-[#E8EDF6]">
            {campaign.name}
          </h1>
        </div>
        <span className={`tag ${isGm ? 'tag-gm' : ''} ml-2 font-num text-[11px]`}>
          {isGm ? 'Mestre' : 'Jogador'}
        </span>
      </div>

      {/* Ações Rápidas & Convite */}
      <div className="flex items-center gap-3">
        <button
          onClick={copyCode}
          title="Clique para copiar o código de convite"
          className="group flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 text-xs font-num text-[#B4BECC] transition-all hover:border-[#A98BFF]/40 hover:bg-white/[0.04]"
        >
          <span className="text-[#7C8899] group-hover:text-[#A98BFF]">Convite</span>
          <strong className="text-[#E8EDF6]">{campaign.invite_code}</strong>
          <span className="text-[#7C8899]">{copied ? <Check size={14} /> : <Copy size={14} />}</span>
        </button>

        <button className="btn btn-ghost text-xs" onClick={onLeave}>
          <SignOut size={16} /> Sair da mesa
        </button>
      </div>
    </header>
  );
}

