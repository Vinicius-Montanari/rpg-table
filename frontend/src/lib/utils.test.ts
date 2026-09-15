import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('resolve conflito de utilitários do Tailwind mantendo o último', () => {
    expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4');
  });

  it('ignora valores falsos', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b');
  });
});
