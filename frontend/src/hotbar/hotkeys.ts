export type HotkeyTarget = { kind: 'slot'; index: number } | { kind: 'page'; index: number } | null;

/** Teclas da barra: 1…9,0 usam espaços; Shift+1…5 trocam de página. */
export function hotkeyTarget(e: { code: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): HotkeyTarget {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const match = /^Digit(\d)$/.exec(e.code);
  if (!match) return null;
  const digit = Number(match[1]);
  if (e.shiftKey) return digit >= 1 && digit <= 5 ? { kind: 'page', index: digit - 1 } : null;
  return { kind: 'slot', index: digit === 0 ? 9 : digit - 1 };
}
