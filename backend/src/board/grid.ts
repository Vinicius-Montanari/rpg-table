/**
 * Geometria do tabuleiro — módulo PURO (sem estado/banco).
 */

export interface Cell {
  x: number;
  y: number;
}

/**
 * Snap-to-Grid: converte uma posição física em pixels para a célula do grid
 * mais próxima. Ex.: gridSize=50, (73, 112) -> célula (1, 2).
 */
export function snapToCell(pxX: number, pxY: number, gridSize: number): Cell {
  if (gridSize <= 0) {
    throw new Error('gridSize deve ser maior que zero');
  }
  return {
    x: Math.round(pxX / gridSize),
    y: Math.round(pxY / gridSize),
  };
}

/** Converte uma célula do grid de volta para a posição física em pixels. */
export function cellToPixels(cellX: number, cellY: number, gridSize: number): Cell {
  return { x: cellX * gridSize, y: cellY * gridSize };
}
