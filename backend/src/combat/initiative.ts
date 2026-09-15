import type { CharacterSheet } from '../models/sheet.model.js';
import type { Monster } from '../models/monster.model.js';

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const match = value.trim().match(/^([+-]?\d+)/);
    if (match) return Number(match[1]);
  }
  return null;
}

const abilityModifier = (score: number) => Math.floor((score - 10) / 2);

/** Campo "iniciativa" (se diferente de 0); senão modificador de Destreza; senão 0. */
export function sheetInitiative(sheet: CharacterSheet): number {
  const fields = (sheet.sections ?? []).flatMap((s) => s.fields ?? []);
  const init = toNumber(fields.find((f) => f.id === 'iniciativa')?.value);
  if (init) return init;
  const dex = fields.find((f) => f.id === 'destreza' || f.id === 'attr_des');
  if (dex && typeof dex.modifier === 'number') return dex.modifier;
  const attr = sheet.attributes?.DES;
  return typeof attr?.modifier === 'number' ? attr.modifier : 0;
}

/** "Iniciativa" é o modificador; "DES" com valor ≥ 6 (sem sinal) é o atributo e vira modificador. */
export function monsterInitiative(monster: Pick<Monster, 'stats'>): number {
  const stat = (re: RegExp) => monster.stats.find((s) => re.test(s.label.trim()));
  const init = stat(/^iniciativa$/i);
  const initValue = init ? toNumber(init.value) : null;
  if (initValue !== null) return initValue;

  const dex = stat(/^(des|destreza|dex)$/i);
  const dexValue = dex ? toNumber(dex.value) : null;
  if (!dex || dexValue === null) return 0;
  const signed = typeof dex.value === 'string' && /^[+-]/.test(dex.value.trim());
  return !signed && Math.abs(dexValue) >= 6 ? abilityModifier(dexValue) : dexValue;
}
