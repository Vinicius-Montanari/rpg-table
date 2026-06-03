// Espelha backend/src/sheets/clickToRoll.ts (módulo puro).
export function buildAttributeRoll(modifier: number): string {
  const sign = modifier >= 0 ? '+' : '';
  return `/r 1d20${sign}${modifier}`;
}
