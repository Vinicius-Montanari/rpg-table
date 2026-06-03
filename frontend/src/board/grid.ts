// Geometria do tabuleiro — espelha backend/src/board/grid.ts (módulo puro).

export interface Cell {
  x: number;
  y: number;
}

/** Snap-to-Grid: posição física (px) -> célula mais próxima. */
export function snapToCell(pxX: number, pxY: number, gridSize: number): Cell {
  if (gridSize <= 0) throw new Error('gridSize deve ser maior que zero');
  return { x: Math.round(pxX / gridSize), y: Math.round(pxY / gridSize) };
}

/** Célula -> posição física (px) do canto superior-esquerdo. */
export function cellToPixels(cellX: number, cellY: number, gridSize: number): Cell {
  return { x: cellX * gridSize, y: cellY * gridSize };
}
