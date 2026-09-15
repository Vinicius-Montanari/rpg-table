import { useEffect } from 'react';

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
      className="fixed z-50 min-w-44 overflow-hidden rounded-xl border border-amber-500/30 bg-[#0e1017]/95 py-1.5 shadow-2xl backdrop-blur-md glow-gold"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, i) => (
        <button
          key={i}
          className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-amber-500/15 ${
            item.danger ? 'text-red-400 hover:text-red-300' : 'text-zinc-200 hover:text-amber-300'
          }`}
          onClick={() => {
            item.onClick();
            onClose();
          }}
        >
          <span>{item.label}</span>
          <span className="text-[10px] opacity-60">➔</span>
        </button>
      ))}
    </div>
  );
}

