/**
 * Click-to-Roll — módulo puro. Constrói o comando de rolagem a partir do
 * modificador de um atributo/perícia da ficha (ex.: +2 -> "/r 1d20+2").
 */
export function buildAttributeRoll(modifier: number): string {
  const sign = modifier >= 0 ? '+' : '';
  return `/r 1d20${sign}${modifier}`;
}
