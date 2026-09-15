import { useEffect } from 'react';
import { cn } from '@/lib/utils';

export interface MenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
}

export function ContextMenu({
  x,
  y,
  items,
  onClose,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}) {
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener('click', close);
    window.addEventListener('contextmenu', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('contextmenu', close);
    };
  }, [onClose]);

  if (items.length === 0) return null;

  return (
    <div
      role="menu"
      className="fixed z-50 min-w-44 overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-xl"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, i) => (
        <button
          key={i}
          type="button"
          role="menuitem"
          className={cn(
            'flex w-full items-center px-3 py-2 text-left text-[13px] transition-colors hover:bg-accent',
            item.danger ? 'text-destructive' : 'text-popover-foreground',
          )}
          onClick={() => {
            item.onClick();
            onClose();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
