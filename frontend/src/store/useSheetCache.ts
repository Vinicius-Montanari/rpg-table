import { create } from 'zustand';
import type { CharacterSheet, SheetField } from '../types';

export interface FieldPatch {
  sheetId: string;
  fieldId: string;
  patch: Partial<SheetField>;
  at: number;
}

interface SheetCacheState {
  sheets: Record<string, CharacterSheet>;
  /** Último campo alterado fora da gaveta (ex.: a barra gastou um espaço de magia). */
  lastPatch: FieldPatch | null;
  put: (sheet: CharacterSheet) => void;
  patchField: (sheetId: string, fieldId: string, patch: Partial<SheetField>) => CharacterSheet | null;
  reset: () => void;
}

export const useSheetCache = create<SheetCacheState>((set, get) => ({
  sheets: {},
  lastPatch: null,
  put: (sheet) => set((s) => ({ sheets: { ...s.sheets, [sheet._id]: sheet } })),
  patchField: (sheetId, fieldId, patch) => {
    const sheet = get().sheets[sheetId];
    if (!sheet) return null;
    const next: CharacterSheet = {
      ...sheet,
      sections: sheet.sections.map((section) => ({ ...section, fields: section.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)) })),
    };
    set((s) => ({ sheets: { ...s.sheets, [sheetId]: next }, lastPatch: { sheetId, fieldId, patch, at: Date.now() } }));
    return next;
  },
  reset: () => set({ sheets: {}, lastPatch: null }),
}));
