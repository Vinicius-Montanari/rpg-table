import type { ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { useMesaStore } from '../../store/useMesaStore';
import { HudIconButton, HudPanel } from './Hud';

/** Gaveta à direita, ao lado do trilho, sem cobrir a base (spec 5.1). */
export function Drawer({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <HudPanel
      role="complementary"
      aria-label={title}
      className="absolute top-[84px] right-[88px] bottom-[104px] z-20 flex w-[392px] flex-col overflow-hidden animate-in fade-in-0 slide-in-from-right-4"
    >
      <div className="flex items-center gap-2 border-b border-border/60 py-2.5 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold">{title}</h2>
          {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
        <HudIconButton label="Fechar" side="bottom" onClick={() => useMesaStore.getState().closeDrawer()}>
          <X size={16} />
        </HudIconButton>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </HudPanel>
  );
}
