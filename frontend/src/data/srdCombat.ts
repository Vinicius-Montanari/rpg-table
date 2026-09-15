import type { SheetField } from '../types';

/** Espaços de magia de 1º nível no nível 1 do personagem (SRD 5.1). */
export const SPELL_SLOTS_LEVEL_1: Record<string, number> = { Mago: 2, Clérigo: 2, Bardo: 2, Druida: 2, Feiticeiro: 2, Bruxo: 1 };

const FINESSE = /(adaga|rapi[eé]ra|espada curta|cimitarra|dardo)/i;
const RANGED = /(arco|besta|dardo)/i;

/** "Espada Longa (1d8)" vira campo de ataque; armadura, kits e itens sem dado ficam de fora. */
export function weaponAttackField(equipment: string, index: number, mods: { FOR: number; DES: number }, proficiency = 2): SheetField | null {
  const match = equipment.match(/^(?:\d+x\s+)?(.+?)\s*\((\d+d\d+)\)\s*$/);
  if (!match) return null;
  const label = match[1].trim();
  const ability = RANGED.test(label) ? mods.DES : FINESSE.test(label) ? Math.max(mods.FOR, mods.DES) : mods.FOR;
  const damageMod = ability === 0 ? '' : ability > 0 ? `+${ability}` : `${ability}`;
  return { id: `atk_${index}`, label, type: 'attack', attackBonus: proficiency + ability, damage: `${match[2]}${damageMod}` };
}
