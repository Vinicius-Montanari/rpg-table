import { FORMULA_REGEX, d20Formula, type ActionPlan, type ChatCommand, type RollMode } from '../hotbar/actions';
import type { CharacterSheet, Monster, MonsterAttack } from '../types';

export interface MonsterAction {
  id: string;
  label: string;
  kind: 'attack' | 'spell';
  detail: string;
  plan: (opts: { mode: RollMode; secret: boolean }) => ActionPlan;
}

const command = (formula: string, label: string, secret: boolean): ChatCommand => ({ content: `${secret ? '/gmroll' : '/r'} ${formula}`, label });
const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** "+4" → 4; vazio → 0; qualquer outra coisa → null. */
export function parseBonus(bonus: string | undefined): number | null {
  const text = (bonus ?? '').replace(/\s/g, '');
  if (text === '') return 0;
  return /^[+-]?\d+$/.test(text) ? Number(text) : null;
}

export function planMonsterAttack(monsterName: string, attack: MonsterAttack, opts: { mode: RollMode; secret: boolean }): ActionPlan {
  const bonus = parseBonus(attack.bonus);
  if (bonus === null) return { ok: false, reason: `O bônus de ${attack.name} precisa estar no formato +4.` };
  const damage = (attack.damage ?? '').replace(/\s/g, '');
  if (damage && !FORMULA_REGEX.test(damage)) return { ok: false, reason: `O dano de ${attack.name} precisa estar no formato 1d6+2.` };
  const commands = [command(d20Formula(bonus, opts.mode), `${monsterName}: ${attack.name} — acerto`, opts.secret)];
  if (damage) commands.push(command(damage, `${monsterName}: ${attack.name} — dano`, opts.secret));
  return { ok: true, commands };
}

/** Até 10 ações do bestiário: ataques primeiro, depois magias. */
export function monsterActions(monster: Monster): MonsterAction[] {
  const attacks: MonsterAction[] = monster.attacks
    .filter((a) => a.name.trim())
    .map((attack, i) => ({
      id: `atk-${i}`,
      label: attack.name,
      kind: 'attack',
      detail: [attack.bonus && `Acerto ${attack.bonus}`, attack.damage].filter(Boolean).join(' · '),
      plan: (opts) => planMonsterAttack(monster.name, attack, opts),
    }));
  const spells: MonsterAction[] = monster.spells
    .filter((s) => s.name.trim())
    .map((spell, i) => ({
      id: `spell-${i}`,
      label: spell.name,
      kind: 'spell',
      detail: spell.description ?? '',
      plan: () => ({ ok: true, commands: [{ content: `${monster.name} lançou ${spell.name}` }] }),
    }));
  return [...attacks, ...spells].slice(0, 10);
}

/** Teste em grupo: rola, em segredo, a perícia de cada ficha (modificador 0 se não houver). */
export function groupCheckCommands(sheets: CharacterSheet[], skillName: string): ChatCommand[] {
  const target = normalize(skillName);
  return sheets.map((sheet) => {
    const field = sheet.sections.flatMap((s) => s.fields).find((f) => f.type === 'skill' && normalize(f.label).startsWith(target));
    return command(d20Formula(field?.modifier ?? 0, 'norm'), `${sheet.name} — ${skillName}`, true);
  });
}

export function monsterStat(monster: Monster, labels: string[]): string | null {
  const wanted = labels.map(normalize);
  const stat = monster.stats.find((s) => wanted.includes(normalize(s.label)));
  return stat ? String(stat.value) : null;
}
