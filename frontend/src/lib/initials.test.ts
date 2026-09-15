import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
  it('usa a primeira letra do primeiro e do último nome', () => {
    expect(initials('Vinicius Montanari')).toBe('VM');
    expect(initials('ana maria de souza')).toBe('AS');
  });

  it('usa uma letra para nome único e ? para vazio', () => {
    expect(initials('Lyra')).toBe('L');
    expect(initials('   ')).toBe('?');
  });
});
