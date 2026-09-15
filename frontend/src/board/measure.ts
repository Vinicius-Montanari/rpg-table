import type { Cell } from './grid';

export const METERS_PER_CELL = 1.5;

/** Distância em células com diagonal valendo 1 (regra padrão do 5e). */
export function cellDistance(a: Cell, b: Cell): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** "4,5 m" */
export function formatMeters(cells: number, metersPerCell = METERS_PER_CELL): string {
  const meters = Math.round(cells * metersPerCell * 10) / 10;
  return `${String(meters).replace('.', ',')} m`;
}
