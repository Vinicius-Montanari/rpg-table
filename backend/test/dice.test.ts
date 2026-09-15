import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiceError, MAX_DICE, rollDice } from '../src/dice/parser.js';

describe('Dice Parser — entradas válidas', () => {
  it('/r 1d20 retorna 1 rolagem entre 1 e 20, sem modificador', () => {
    const r = rollDice('/r 1d20');
    expect(r.rolls).toHaveLength(1);
    expect(r.modifier).toBe(0);
    expect(r.rolls[0]).toBeGreaterThanOrEqual(1);
    expect(r.rolls[0]).toBeLessThanOrEqual(20);
    expect(r.total).toBe(r.rolls[0]);
    expect(r.formula).toBe('1d20');
  });

  it('/roll 3d6+5 retorna 3 rolagens, modificador 5 e total correto', () => {
    const r = rollDice('/roll 3d6+5');
    expect(r.rolls).toHaveLength(3);
    expect(r.modifier).toBe(5);
    for (const v of r.rolls) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
    const soma = r.rolls.reduce((a, b) => a + b, 0);
    expect(r.total).toBe(soma + 5);
    expect(r.formula).toBe('3d6+5');
  });

  it('/r 2d10-2 aceita modificador negativo', () => {
    const r = rollDice('/r 2d10-2');
    expect(r.rolls).toHaveLength(2);
    expect(r.modifier).toBe(-2);
    const soma = r.rolls.reduce((a, b) => a + b, 0);
    expect(r.total).toBe(soma - 2);
    expect(r.formula).toBe('2d10-2');
  });
});

describe('Dice Parser — entradas inválidas', () => {
  it('/r 0d20 é rejeitado (zero dados)', () => {
    expect(() => rollDice('/r 0d20')).toThrow(DiceError);
  });

  it('/r 1d0 é rejeitado (zero faces)', () => {
    expect(() => rollDice('/r 1d0')).toThrow(DiceError);
  });

  it(`/r 99999d20 é rejeitado (acima do limite de ${MAX_DICE})`, () => {
    expect(() => rollDice('/r 99999d20')).toThrow(DiceError);
  });

  it('formato totalmente inválido é rejeitado', () => {
    expect(() => rollDice('/r abc')).toThrow(DiceError);
    expect(() => rollDice('ola mundo')).toThrow(DiceError);
  });
});

describe('Dice Parser — aleatoriedade segura', () => {
  afterEach(() => vi.restoreAllMocks());

  it('NÃO usa Math.random() (usa crypto)', () => {
    const spy = vi.spyOn(Math, 'random');
    for (let i = 0; i < 200; i++) {
      rollDice('/r 5d20+1');
    }
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('Dice Parser — manter maiores e menores (vantagem)', () => {
  it('/r 2d20kh1+5 soma só o maior dado', () => {
    const r = rollDice('/r 2d20kh1+5');
    expect(r.rolls).toHaveLength(2);
    expect(r.kept).toEqual([Math.max(...r.rolls)]);
    expect(r.total).toBe(Math.max(...r.rolls) + 5);
    expect(r.formula).toBe('2d20kh1+5');
  });

  it('/r 2d20kl1-1 soma só o menor dado', () => {
    const r = rollDice('/r 2d20kl1-1');
    expect(r.kept).toEqual([Math.min(...r.rolls)]);
    expect(r.total).toBe(Math.min(...r.rolls) - 1);
    expect(r.formula).toBe('2d20kl1-1');
  });

  it('/r 4d6kh3 mantém os três maiores', () => {
    const r = rollDice('/r 4d6kh3');
    const best = [...r.rolls].sort((a, b) => b - a).slice(0, 3);
    expect(r.kept).toEqual(best);
    expect(r.total).toBe(best.reduce((a, b) => a + b, 0));
  });

  it('manter mais dados do que rolou é inválido', () => {
    expect(() => rollDice('/r 2d20kh3')).toThrow(DiceError);
    expect(() => rollDice('/r 2d20kh0')).toThrow(DiceError);
  });

  it('sem k, o resultado não tem kept', () => {
    expect(rollDice('/r 1d20').kept).toBeUndefined();
  });
});
