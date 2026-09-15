import { describe, expect, it } from 'vitest';
import { errorMessage } from './errors';

describe('errorMessage', () => {
  it('usa a mensagem do Error', () => {
    expect(errorMessage(new Error('Código de convite inválido'), 'Falhou')).toBe('Código de convite inválido');
  });

  it('usa o fallback quando não é Error ou a mensagem está vazia', () => {
    expect(errorMessage('x', 'Falhou')).toBe('Falhou');
    expect(errorMessage(new Error(''), 'Falhou')).toBe('Falhou');
  });
});
