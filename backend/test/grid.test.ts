import { describe, expect, it } from 'vitest';
import { cellToPixels, snapToCell } from '../src/board/grid.js';

describe('Snap-to-Grid (validação geométrica)', () => {
  it('grid 50px: (73, 112) -> célula (1, 2)', () => {
    expect(snapToCell(73, 112, 50)).toEqual({ x: 1, y: 2 });
  });

  it('a célula (1, 2) volta para a posição física exata (50px, 100px)', () => {
    expect(cellToPixels(1, 2, 50)).toEqual({ x: 50, y: 100 });
  });

  it('encaixa na célula mais próxima (arredondamento)', () => {
    // 80/50 = 1.6 -> mais próximo da célula 2 (origem 100) do que da 1 (origem 50)
    expect(snapToCell(80, 80, 50)).toEqual({ x: 2, y: 2 });
    // 60/50 = 1.2 -> mais próximo da célula 1
    expect(snapToCell(60, 60, 50)).toEqual({ x: 1, y: 1 });
    expect(snapToCell(0, 0, 50)).toEqual({ x: 0, y: 0 });
  });

  it('rejeita gridSize inválido', () => {
    expect(() => snapToCell(10, 10, 0)).toThrow();
    expect(() => snapToCell(10, 10, -5)).toThrow();
  });
});
