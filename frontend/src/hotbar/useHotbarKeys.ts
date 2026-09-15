import { useEffect } from 'react';
import { hotkeyTarget } from './hotkeys';

/** 1…9,0 usam espaços da página ativa; Shift+1…5 trocam de página. Não age com foco em campo ou diálogo aberto. */
export function useHotbarKeys(onSlot: (index: number) => void, onPage: (index: number) => void) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const hit = hotkeyTarget(e);
      if (!hit) return;
      e.preventDefault();
      if (hit.kind === 'slot') onSlot(hit.index);
      else onPage(hit.index);
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onSlot, onPage]);
}
