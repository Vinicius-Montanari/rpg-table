import { randomInt } from 'node:crypto';

/**
 * Dice Parser — módulo PURO (sem banco, rede ou estado global).
 * Interpreta comandos de rolagem no formato `/r XdY+Z` (ou `/roll`).
 */

/** Limite máximo de dados por rolagem (RF16) — evita estouro de CPU/memória. */
export const MAX_DICE = 100;
/** Limite máximo de faces — proteção adicional contra abuso. */
export const MAX_FACES = 1000;

/** Regex padrão de RPG: /r 2d20+5, /roll 1d6-2, etc. */
const DICE_REGEX = /^\/r(?:oll)?\s+(\d+)d(\d+)(?:([-+]\d+))?$/;

/** Detecta se uma string é um comando de rolagem (válido ou não). */
export function isDiceCommand(input: string): boolean {
  return /^\/r(?:oll)?\b/.test(input.trim());
}

export interface RollResult {
  total: number;
  rolls: number[];
  modifier: number;
  formula: string;
}

/** Erro de rolagem inválida (formato ou valores fora dos limites). */
export class DiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DiceError';
  }
}

/**
 * Interpreta e executa uma rolagem. Lança DiceError em entradas inválidas.
 * A aleatoriedade usa `crypto.randomInt` (criptograficamente segura),
 * nunca `Math.random()`.
 */
export function rollDice(input: string): RollResult {
  const match = DICE_REGEX.exec(input.trim());
  if (!match) {
    throw new DiceError('Formato de rolagem inválido. Use /r XdY+Z (ex: /r 2d20+5).');
  }

  const count = Number(match[1]);
  const faces = Number(match[2]);
  const modifier = match[3] ? Number(match[3]) : 0;

  if (count < 1) {
    throw new DiceError('Quantidade de dados deve ser ao menos 1.');
  }
  if (count > MAX_DICE) {
    throw new DiceError(`Quantidade de dados excede o limite de ${MAX_DICE}.`);
  }
  if (faces < 1) {
    throw new DiceError('Número de faces deve ser ao menos 1.');
  }
  if (faces > MAX_FACES) {
    throw new DiceError(`Número de faces excede o limite de ${MAX_FACES}.`);
  }

  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    // randomInt(min, max) -> [min, max) ; somamos 1 nas faces para incluir o topo.
    rolls.push(randomInt(1, faces + 1));
  }

  const total = rolls.reduce((acc, n) => acc + n, 0) + modifier;
  const modPart = modifier === 0 ? '' : modifier > 0 ? `+${modifier}` : `${modifier}`;
  const formula = `${count}d${faces}${modPart}`;

  return { total, rolls, modifier, formula };
}
