import { useEffect } from 'react';
import { DiceFive } from '@phosphor-icons/react';
import { useMesaStore, type RollToast } from '../../store/useMesaStore';
import { cn } from '@/lib/utils';

const TOAST_MS = 5000;

function ToastItem({ toast }: { toast: RollToast }) {
  const { entry } = toast;
  useEffect(() => {
    const handle = setTimeout(() => useMesaStore.getState().dismissToast(toast.id), TOAST_MS);
    return () => clearTimeout(handle);
  }, [toast.id]);

  return (
    <button
      type="button"
      onClick={() => useMesaStore.getState().openDrawer('chat')}
      className="kn-hud pointer-events-auto block w-full px-3 py-2 text-left animate-in fade-in-0 slide-in-from-bottom-2"
    >
      {entry.kind === 'dice' ? (
        <span className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <DiceFive size={12} />
              {entry.username}
            </span>
            {entry.label && <span className="block truncate text-[12.5px] font-medium">{entry.label}</span>}
            <span className="font-num block text-[13px]">{entry.formula}</span>
          </span>
          <span className="font-num text-2xl font-semibold">{entry.total}</span>
        </span>
      ) : (
        <span className="block text-[12.5px]">
          <span className="font-semibold">{entry.username}</span> <span className="text-secondary-foreground">{entry.content}</span>
        </span>
      )}
    </button>
  );
}

/** Rolagens e mensagens que chegam com o chat fechado. Ficam à esquerda da gaveta aberta. */
export function RollToasts() {
  const toasts = useMesaStore((s) => s.toasts);
  const drawer = useMesaStore((s) => s.drawer);
  return (
    <div aria-live="polite" className={cn('pointer-events-none absolute bottom-[104px] z-30 flex w-[300px] flex-col gap-2', drawer ? 'right-[492px]' : 'right-[88px]')}>
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
