import type { ReactNode } from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface TokenMenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  icon?: ReactNode;
}

/** Menu de contexto do token, ancorado no ponto do clique direito. */
export function TokenMenu({ x, y, items, onClose }: { x: number; y: number; items: TokenMenuItem[]; onClose: () => void }) {
  if (items.length === 0) return null;
  return (
    <DropdownMenu open modal={false} onOpenChange={(open) => !open && onClose()}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="fixed h-px w-px" style={{ left: x, top: y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={4} className="min-w-44">
        {items.map((item) => (
          <DropdownMenuItem key={item.label} onSelect={item.onSelect} className={cn('cursor-pointer gap-2', item.danger && 'text-destructive focus:text-destructive')}>
            {item.icon}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
