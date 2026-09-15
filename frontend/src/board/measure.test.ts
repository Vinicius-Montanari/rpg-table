import { describe, expect, it } from 'vitest';
import { cellDistance, formatMeters } from './measure';

describe('medir', () => {
  it('diagonal conta 1 célula (Chebyshev)', () => {
    expect(cellDistance({ x: 2, y: 2 }, { x: 5, y: 3 })).toBe(3);
    expect(cellDistance({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(4);
    expect(cellDistance({ x: 3, y: 1 }, { x: 3, y: 1 })).toBe(0);
  });

  it('formata metros com vírgula decimal', () => {
    expect(formatMeters(3)).toBe('4,5 m');
    expect(formatMeters(4)).toBe('6 m');
    expect(formatMeters(0)).toBe('0 m');
  });
});
