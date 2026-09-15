export const SLOTS_PER_PAGE = 10;
export const MAX_PAGES = 5;

export type HotbarSlot = { type: 'field'; fieldId: string } | { type: 'macro'; label: string; formula: string };

export interface HotbarPage {
  id: string;
  name: string;
  slots: (HotbarSlot | null)[];
}

/** Guardada em customData.hotbar da ficha. */
export interface Hotbar {
  version: 1;
  activePage: number;
  pages: HotbarPage[];
}

let pageSeq = 0;
const pageId = () => `p-${Date.now().toString(36)}-${++pageSeq}`;
const blankSlots = (): (HotbarSlot | null)[] => Array(SLOTS_PER_PAGE).fill(null);

export function emptyHotbar(): Hotbar {
  return { version: 1, activePage: 0, pages: [{ id: pageId(), name: 'Página 1', slots: blankSlots() }] };
}

function isSlot(value: unknown): value is HotbarSlot {
  if (!value || typeof value !== 'object') return false;
  const s = value as Record<string, unknown>;
  return (s.type === 'field' && typeof s.fieldId === 'string') || (s.type === 'macro' && typeof s.label === 'string' && typeof s.formula === 'string');
}

/** Lê customData.hotbar; o que estiver fora do formato vira espaço vazio ou barra vazia. */
export function readHotbar(customData: Record<string, unknown> | undefined): Hotbar {
  const raw = customData?.hotbar as { version?: unknown; activePage?: unknown; pages?: unknown } | undefined;
  if (!raw || raw.version !== 1 || !Array.isArray(raw.pages) || raw.pages.length === 0) return emptyHotbar();

  const pages: HotbarPage[] = raw.pages.slice(0, MAX_PAGES).map((p: { id?: unknown; name?: unknown; slots?: unknown[] }, i) => ({
    id: typeof p?.id === 'string' ? p.id : pageId(),
    name: typeof p?.name === 'string' && p.name.trim() ? p.name : `Página ${i + 1}`,
    slots: Array.from({ length: SLOTS_PER_PAGE }, (_, j) => {
      const slot = p?.slots?.[j];
      return isSlot(slot) ? slot : null;
    }),
  }));
  const activePage = typeof raw.activePage === 'number' && Number.isInteger(raw.activePage) ? Math.min(Math.max(raw.activePage, 0), pages.length - 1) : 0;
  return { version: 1, activePage, pages };
}

function replacePage(hb: Hotbar, index: number, page: HotbarPage): Hotbar {
  return { ...hb, pages: hb.pages.map((p, i) => (i === index ? page : p)) };
}

function sameSlot(a: HotbarSlot | null, b: HotbarSlot): boolean {
  if (!a) return false;
  if (a.type === 'field' && b.type === 'field') return a.fieldId === b.fieldId;
  if (a.type === 'macro' && b.type === 'macro') return a.label === b.label && a.formula === b.formula;
  return false;
}

const validIndex = (i: number) => Number.isInteger(i) && i >= 0 && i < SLOTS_PER_PAGE;

export function setSlot(hb: Hotbar, pageIndex: number, slotIndex: number, slot: HotbarSlot | null): Hotbar {
  const page = hb.pages[pageIndex];
  if (!page || !validIndex(slotIndex)) return hb;
  return replacePage(hb, pageIndex, { ...page, slots: page.slots.map((s, i) => (i === slotIndex ? slot : s)) });
}

/** Coloca no primeiro espaço livre da página ativa. Se já estiver lá, devolve o índice existente. */
export function pinToFirstFree(hb: Hotbar, slot: HotbarSlot): { hotbar: Hotbar; index: number | null } {
  const page = hb.pages[hb.activePage];
  const existing = page.slots.findIndex((s) => sameSlot(s, slot));
  if (existing >= 0) return { hotbar: hb, index: existing };
  const free = page.slots.indexOf(null);
  if (free < 0) return { hotbar: hb, index: null };
  return { hotbar: setSlot(hb, hb.activePage, free, slot), index: free };
}

export function moveSlot(hb: Hotbar, pageIndex: number, from: number, to: number): Hotbar {
  const page = hb.pages[pageIndex];
  if (!page || from === to || !validIndex(from) || !validIndex(to)) return hb;
  const slots = [...page.slots];
  [slots[from], slots[to]] = [slots[to], slots[from]];
  return replacePage(hb, pageIndex, { ...page, slots });
}

export function addPage(hb: Hotbar, name?: string): Hotbar {
  if (hb.pages.length >= MAX_PAGES) return hb;
  const pages = [...hb.pages, { id: pageId(), name: name?.trim() || `Página ${hb.pages.length + 1}`, slots: blankSlots() }];
  return { ...hb, pages, activePage: pages.length - 1 };
}

export function renamePage(hb: Hotbar, pageIndex: number, name: string): Hotbar {
  const page = hb.pages[pageIndex];
  if (!page || !name.trim()) return hb;
  return replacePage(hb, pageIndex, { ...page, name: name.trim().slice(0, 24) });
}

export function removePage(hb: Hotbar, pageIndex: number): Hotbar {
  if (hb.pages.length <= 1 || !hb.pages[pageIndex]) return hb;
  const pages = hb.pages.filter((_, i) => i !== pageIndex);
  const activePage = hb.activePage > pageIndex ? hb.activePage - 1 : Math.min(hb.activePage, pages.length - 1);
  return { ...hb, pages, activePage };
}

export function setActivePage(hb: Hotbar, pageIndex: number): Hotbar {
  if (pageIndex < 0 || pageIndex >= hb.pages.length || pageIndex === hb.activePage) return hb;
  return { ...hb, activePage: pageIndex };
}

/** Esvazia espaços que apontam para campos que não existem mais na ficha. */
export function pruneMissing(hb: Hotbar, fieldIds: Set<string>): Hotbar {
  let changed = false;
  const pages = hb.pages.map((p) => ({
    ...p,
    slots: p.slots.map((s) => {
      if (s?.type === 'field' && !fieldIds.has(s.fieldId)) {
        changed = true;
        return null;
      }
      return s;
    }),
  }));
  return changed ? { ...hb, pages } : hb;
}

export function findFieldSlot(hb: Hotbar, fieldId: string): { page: number; index: number } | null {
  for (let page = 0; page < hb.pages.length; page++) {
    const index = hb.pages[page].slots.findIndex((s) => s?.type === 'field' && s.fieldId === fieldId);
    if (index >= 0) return { page, index };
  }
  return null;
}

/** Tecla do espaço: 1…9, 0. */
export const keyForIndex = (index: number) => String((index + 1) % 10);
