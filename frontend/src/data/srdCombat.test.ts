import { describe, expect, it } from 'vitest';
import { weaponAttackField } from './srdCombat';

const mods = { FOR: 3, DES: 1 };

describe('weaponAttackField', () => {
  it('arma corpo a corpo usa FOR no acerto e no dano', () => {
    expect(weaponAttackField('Espada Longa (1d8)', 0, mods)).toEqual({ id: 'atk_0', label: 'Espada Longa', type: 'attack', attackBonus: 5, damage: '1d8+3' });
  });

  it('arma de acuidade usa o maior entre FOR e DES; à distância usa DES', () => {
    expect(weaponAttackField('Adaga (1d4)', 1, { FOR: -1, DES: 3 })).toMatchObject({ attackBonus: 5, damage: '1d4+3' });
    expect(weaponAttackField('10x Dardos (1d4)', 2, mods)).toMatchObject({ label: 'Dardos', attackBonus: 3, damage: '1d4+1' });
  });

  it('item sem dado de dano não vira ataque', () => {
    expect(weaponAttackField('Cota de Malha (CA 16)', 0, mods)).toBeNull();
    expect(weaponAttackField('Kit de Explorador', 0, mods)).toBeNull();
  });
});
