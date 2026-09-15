import type { CharacterSheet } from '../types';

const DND = new Set(['DND_5E', 'D&D 5e']);

/** Nome do sistema da ficha para mostrar na interface. */
export function sheetSystemLabel(sheet: Pick<CharacterSheet, 'system' | 'templateKey'>): string {
  if (sheet.templateKey === 'dnd5e' || DND.has(sheet.system)) return 'D&D 5e';
  if (!sheet.system || sheet.system === 'GENERIC') return 'Sistema próprio';
  return sheet.system;
}
