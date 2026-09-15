import type { HTMLAttributes, ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function HudPanel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('kn-hud', className)} {...props} />;
}

interface HudIconButtonProps {
  label: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  active?: boolean;
  /** Barra violeta à esquerda quando ativo (ferramentas). */
  indicator?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

export function HudIconButton({ label, side = 'right', active = false, indicator = false, disabled, onClick, children }: HudIconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={indicator ? active : undefined}
          disabled={disabled}
          onClick={onClick}
          className={cn(
            'relative flex h-10 w-10 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-50',
            active && 'bg-primary/15 text-foreground',
          )}
        >
          {indicator && active && (
            <span className="absolute top-1/2 -left-1.5 h-[18px] w-[3px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_12px_hsl(var(--ring)/0.6)]" />
          )}
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
