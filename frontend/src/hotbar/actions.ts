import type { SheetField, SheetSection } from '../types';

export type RollMode = 'norm' | 'adv' | 'dis';

export const FORMULA_REGEX = /^\d+d\d+(k[hl]\d+)?([+-]\d+)?$/;

export interface ChatCommand {
  /** "/r 1d20+5", "/gmroll 2d6" ou uma mensagem comum ("Lançou Escudo"). */
  content: string;
  label?: string;
}

export interface Spend {
  fieldId: string;
  kind: 'slot' | 'quantity';
}

export type ActionPlan = { ok: true; commands: ChatCommand[]; spend?: Spend } | { ok: false; reason: string };

export interface ActionContext {
  sections: SheetSection[];
  mode: RollMode;
  secret: boolean;
}

const HOTBAR_TYPES = new Set(['attribute', 'skill', 'attack', 'spell', 'item']);

export const isHotbarField = (field: SheetField) => HOTBAR_TYPES.has(field.type);

const signedMod = (n: number) => (n === 0 ? '' : n > 0 ? `+${n}` : `${n}`);

export function d20Formula(mod: number, mode: RollMode): string {
  const base = mode === 'adv' ? '2d20kh1' : mode === 'dis' ? '2d20kl1' : '1d20';
  return `${base}${signedMod(mod)}`;
}

export function trayFormula({ count, die, mod, mode }: { count: number; die: number; mod: number; mode: RollMode }): string {
  if (count === 1 && die === 20) return d20Formula(mod, mode);
  return `${count}d${die}${signedMod(mod)}`;
}

export function findFieldById(sections: SheetSection[], id: string): SheetField | undefined {
  for (const section of sections) for (const field of section.fields) if (field.id === id) return field;
  return undefined;
}

export function findSpellSlots(sections: SheetSection[], level: number): SheetField | undefined {
  for (const section of sections) for (const field of section.fields) if (field.type === 'resource' && field.spellSlotLevel === level) return field;
  return undefined;
}

const roll = (formula: string, label: string, secret: boolean): ChatCommand => ({ content: `${secret ? '/gmroll' : '/r'} ${formula}`, label });
const damageLabel = (name: string, type?: string) => `${name} — dano${type ? ` (${type})` : ''}`;
const badFormula = (what: string, name: string): ActionPlan => ({ ok: false, reason: `${what} de ${name} precisa estar no formato 1d8+3.` });

/** O que clicar num campo da barra faz: comandos de chat e, se for o caso, o que gastar da ficha. */
export function planFieldAction(field: SheetField, ctx: ActionContext): ActionPlan {
  const { mode, secret } = ctx;
  const name = field.label;

  switch (field.type) {
    case 'attribute':
    case 'skill':
      return { ok: true, commands: [roll(d20Formula(field.modifier ?? 0, mode), `Teste de ${name}`, secret)] };

    case 'attack': {
      if (field.damage && !FORMULA_REGEX.test(field.damage)) return badFormula('O dano', name);
      const commands = [roll(d20Formula(field.attackBonus ?? 0, mode), `${name} — acerto`, secret)];
      if (field.damage) commands.push(roll(field.damage, damageLabel(name, field.damageType), secret));
      return { ok: true, commands };
    }

    case 'spell': {
      const level = field.spellLevel ?? 0;
      let spend: Spend | undefined;
      if (level > 0) {
        const pool = findSpellSlots(ctx.sections, level);
        if (!pool || (pool.max ?? 0) === 0) return { ok: false, reason: `Esta ficha não tem espaços de ${level}º nível.` };
        if (Number(pool.value ?? 0) <= 0) return { ok: false, reason: `Sem espaços de ${level}º nível. Um descanso longo recupera.` };
        spend = { fieldId: pool.id, kind: 'slot' };
      }
      if (field.damage && !FORMULA_REGEX.test(field.damage)) return badFormula('O dano', name);
      if (field.heal && !FORMULA_REGEX.test(field.heal)) return badFormula('A cura', name);

      const save = field.saveDc != null ? ` (CD ${field.saveDc}${field.saveAbility ? ` ${field.saveAbility}` : ''})` : '';
      const commands: ChatCommand[] = [];
      if (field.attackBonus != null) commands.push(roll(d20Formula(field.attackBonus, mode), `${name} — acerto`, secret));
      if (field.damage) commands.push(roll(field.damage, `${damageLabel(name, field.damageType)}${save}`, secret));
      if (field.heal) commands.push(roll(field.heal, `${name} — cura`, secret));
      if (commands.length === 0) commands.push({ content: `Lançou ${name}${save}` });
      return spend ? { ok: true, commands, spend } : { ok: true, commands };
    }

    case 'item': {
      if (field.quantity != null && field.quantity <= 0) return { ok: false, reason: `${name} acabou.` };
      if (field.heal && !FORMULA_REGEX.test(field.heal)) return badFormula('A cura', name);
      if (field.damage && !FORMULA_REGEX.test(field.damage)) return badFormula('O dano', name);
      const commands: ChatCommand[] = [];
      if (field.heal) commands.push(roll(field.heal, `${name} — cura`, secret));
      if (field.damage) commands.push(roll(field.damage, damageLabel(name, field.damageType), secret));
      if (commands.length === 0) commands.push({ content: `Usou ${name}` });
      return field.quantity != null ? { ok: true, commands, spend: { fieldId: field.id, kind: 'quantity' } } : { ok: true, commands };
    }

    default:
      return { ok: false, reason: 'Este campo não pode ser usado pela barra.' };
  }
}

export function planMacro(slot: { label: string; formula: string }, ctx: { secret: boolean }): ActionPlan {
  if (!FORMULA_REGEX.test(slot.formula)) return { ok: false, reason: `A fórmula de ${slot.label} precisa estar no formato 2d6+3.` };
  return { ok: true, commands: [roll(slot.formula, slot.label, ctx.secret)] };
}

export function spendPatch(field: SheetField, kind: Spend['kind']): Partial<SheetField> {
  if (kind === 'slot') return { value: Math.max(0, Number(field.value ?? 0) - 1) };
  return { quantity: Math.max(0, (field.quantity ?? 0) - 1) };
}

const plusMinus = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Resumo curto para a dica do espaço. */
export function describeField(field: SheetField): string {
  const parts: string[] = [];
  const damage = field.damage ? `${field.damage}${field.damageType ? ` ${field.damageType}` : ''}` : '';
  switch (field.type) {
    case 'attribute':
    case 'skill':
      return d20Formula(field.modifier ?? 0, 'norm');
    case 'attack':
      parts.push(`Acerto ${plusMinus(field.attackBonus ?? 0)}`);
      if (damage) parts.push(damage);
      break;
    case 'spell':
      parts.push((field.spellLevel ?? 0) === 0 ? 'Truque' : `${field.spellLevel}º nível`);
      if (field.attackBonus != null) parts.push(`acerto ${plusMinus(field.attackBonus)}`);
      if (field.saveDc != null) parts.push(`CD ${field.saveDc}${field.saveAbility ? ` ${field.saveAbility}` : ''}`);
      if (damage) parts.push(damage);
      if (field.heal) parts.push(`cura ${field.heal}`);
      break;
    case 'item':
      if (field.quantity != null) parts.push(`${field.quantity} ${field.quantity === 1 ? 'restante' : 'restantes'}`);
      if (field.heal) parts.push(`cura ${field.heal}`);
      if (damage) parts.push(damage);
      break;
  }
  return parts.join(' · ');
}
