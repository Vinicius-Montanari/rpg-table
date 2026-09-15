import { describe, expect, it } from 'vitest';
import { d20Formula, describeField, planFieldAction, planMacro, spendPatch, trayFormula } from './actions';
import type { SheetField, SheetSection } from '../types';

const slots = (level: number, value: number, max = 4): SheetField => ({ id: `espacos_nivel_${level}`, label: `${level}º nível`, type: 'resource', value, max, spellSlotLevel: level });
const ctx = (sections: SheetSection[] = [], mode: 'norm' | 'adv' | 'dis' = 'norm', secret = false) => ({ sections, mode, secret });

describe('fórmulas', () => {
  it('d20 com vantagem e desvantagem', () => {
    expect(d20Formula(5, 'norm')).toBe('1d20+5');
    expect(d20Formula(5, 'adv')).toBe('2d20kh1+5');
    expect(d20Formula(-1, 'dis')).toBe('2d20kl1-1');
    expect(d20Formula(0, 'norm')).toBe('1d20');
  });

  it('bandeja só aplica vantagem a 1d20', () => {
    expect(trayFormula({ count: 1, die: 20, mod: 2, mode: 'adv' })).toBe('2d20kh1+2');
    expect(trayFormula({ count: 2, die: 6, mod: -1, mode: 'adv' })).toBe('2d6-1');
    expect(trayFormula({ count: 3, die: 20, mod: 0, mode: 'dis' })).toBe('3d20');
  });
});

describe('planFieldAction', () => {
  it('perícia rola 1d20 + modificador, com label', () => {
    const plan = planFieldAction({ id: 'p', label: 'Percepção', type: 'skill', modifier: 3 }, ctx([], 'adv'));
    expect(plan).toEqual({ ok: true, commands: [{ content: '/r 2d20kh1+3', label: 'Teste de Percepção' }] });
  });

  it('ataque rola acerto e dano; secreto usa /gmroll', () => {
    const adaga: SheetField = { id: 'a', label: 'Adaga', type: 'attack', attackBonus: 5, damage: '1d4+3', damageType: 'perfurante' };
    expect(planFieldAction(adaga, ctx([], 'norm', true))).toEqual({
      ok: true,
      commands: [
        { content: '/gmroll 1d20+5', label: 'Adaga — acerto' },
        { content: '/gmroll 1d4+3', label: 'Adaga — dano (perfurante)' },
      ],
    });
  });

  it('dano fora do formato não rola', () => {
    const plan = planFieldAction({ id: 'a', label: 'Adaga', type: 'attack', attackBonus: 5, damage: 'um d4' }, ctx());
    expect(plan).toEqual({ ok: false, reason: 'O dano de Adaga precisa estar no formato 1d8+3.' });
  });

  it('magia de 1º nível gasta espaço e rola o dano com a CD no label', () => {
    const onda: SheetField = { id: 'o', label: 'Onda Trovejante', type: 'spell', spellLevel: 1, saveDc: 13, saveAbility: 'CON', damage: '2d8', damageType: 'trovão' };
    const plan = planFieldAction(onda, ctx([{ id: 's', title: 'Espaços', fields: [slots(1, 2)] }]));
    expect(plan).toEqual({
      ok: true,
      commands: [{ content: '/r 2d8', label: 'Onda Trovejante — dano (trovão) (CD 13 CON)' }],
      spend: { fieldId: 'espacos_nivel_1', kind: 'slot' },
    });
  });

  it('sem espaço restante ou sem espaços cadastrados, avisa', () => {
    const escudo: SheetField = { id: 'e', label: 'Escudo', type: 'spell', spellLevel: 1 };
    expect(planFieldAction(escudo, ctx([{ id: 's', title: 'E', fields: [slots(1, 0)] }]))).toEqual({ ok: false, reason: 'Sem espaços de 1º nível. Um descanso longo recupera.' });
    expect(planFieldAction(escudo, ctx())).toEqual({ ok: false, reason: 'Esta ficha não tem espaços de 1º nível.' });
  });

  it('magia sem rolagem vira mensagem "Lançou"', () => {
    const escudo: SheetField = { id: 'e', label: 'Escudo', type: 'spell', spellLevel: 1 };
    const plan = planFieldAction(escudo, ctx([{ id: 's', title: 'E', fields: [slots(1, 3)] }]));
    expect(plan).toEqual({ ok: true, commands: [{ content: 'Lançou Escudo' }], spend: { fieldId: 'espacos_nivel_1', kind: 'slot' } });
  });

  it('truque com acerto não gasta espaço', () => {
    const raio: SheetField = { id: 'r', label: 'Raio de Fogo', type: 'spell', spellLevel: 0, attackBonus: 5, damage: '1d10', damageType: 'fogo' };
    const plan = planFieldAction(raio, ctx());
    expect(plan.ok && plan.spend).toBeUndefined();
    expect(plan.ok && plan.commands.map((c) => c.label)).toEqual(['Raio de Fogo — acerto', 'Raio de Fogo — dano (fogo)']);
  });

  it('item desconta quantidade e rola cura; acabou não usa', () => {
    const pocao: SheetField = { id: 'po', label: 'Poção de cura', type: 'item', quantity: 2, heal: '2d4+2' };
    expect(planFieldAction(pocao, ctx())).toEqual({ ok: true, commands: [{ content: '/r 2d4+2', label: 'Poção de cura — cura' }], spend: { fieldId: 'po', kind: 'quantity' } });
    expect(planFieldAction({ ...pocao, quantity: 0 }, ctx())).toEqual({ ok: false, reason: 'Poção de cura acabou.' });
  });

  it('campo de texto não vai para a barra', () => {
    expect(planFieldAction({ id: 't', label: 'Raça', type: 'text', value: 'Elfa' }, ctx()).ok).toBe(false);
  });
});

describe('macro, gasto e descrição', () => {
  it('planMacro valida a fórmula', () => {
    expect(planMacro({ label: 'Ataque furtivo', formula: '2d6' }, { secret: false })).toEqual({ ok: true, commands: [{ content: '/r 2d6', label: 'Ataque furtivo' }] });
    expect(planMacro({ label: 'X', formula: '2 d 6' }, { secret: false }).ok).toBe(false);
  });

  it('spendPatch desconta sem ficar negativo', () => {
    expect(spendPatch(slots(1, 2), 'slot')).toEqual({ value: 1 });
    expect(spendPatch({ id: 'i', label: 'Corda', type: 'item', quantity: 0 }, 'quantity')).toEqual({ quantity: 0 });
  });

  it('describeField resume a ação para a dica', () => {
    expect(describeField({ id: 'a', label: 'Adaga', type: 'attack', attackBonus: 5, damage: '1d4+3', damageType: 'perfurante' })).toBe('Acerto +5 · 1d4+3 perfurante');
    expect(describeField({ id: 's', label: 'Onda', type: 'spell', spellLevel: 1, saveDc: 13, saveAbility: 'CON', damage: '2d8' })).toBe('1º nível · CD 13 CON · 2d8');
    expect(describeField({ id: 'r', label: 'Raio', type: 'spell', spellLevel: 0, attackBonus: 5, damage: '1d10' })).toBe('Truque · acerto +5 · 1d10');
    expect(describeField({ id: 'p', label: 'Poção', type: 'item', quantity: 2, heal: '2d4+2' })).toBe('2 restantes · cura 2d4+2');
    expect(describeField({ id: 'k', label: 'Arcanismo', type: 'skill', modifier: 5 })).toBe('1d20+5');
  });
});
