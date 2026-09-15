import type { CharacterSheet } from '../models/sheet.model.js';

/** O que a mesa mostra de cada personagem no painel do grupo. */
export interface PartyMember {
  sheetId: string;
  ownerId: string;
  name: string;
  /** "Raça · Classe", quando a ficha tiver esses campos. */
  summary: string | null;
  ac: number | null;
  /** null quando a regra de visibilidade da campanha esconde o número (etapa 4). */
  hp: { current: number; max: number } | null;
  hpPercent: number | null;
}

type Field = CharacterSheet['sections'][number]['fields'][number];

function findField(sheet: CharacterSheet, ids: string[]): Field | undefined {
  for (const section of sheet.sections ?? []) {
    for (const field of section.fields ?? []) if (ids.includes(field.id)) return field;
  }
  return undefined;
}

const cleanText = (value: unknown) => (typeof value === 'string' ? value.replace(/\s*\(.*\)\s*$/, '').trim() : '');

export function toPartyMember(sheet: CharacterSheet): PartyMember {
  const race = cleanText(findField(sheet, ['raca', 't_race'])?.value);
  const klass = cleanText(findField(sheet, ['classe_e_nivel', 't_class'])?.value);
  const acValue = findField(sheet, ['classe_de_armadura'])?.value;
  const hp = sheet.derivedStats?.hp ?? { current: 0, max: 0 };

  return {
    sheetId: sheet._id,
    ownerId: sheet.ownerId,
    name: sheet.name,
    summary: [race, klass].filter(Boolean).join(' · ') || null,
    ac: typeof acValue === 'number' ? acValue : null,
    hp: { current: hp.current, max: hp.max },
    hpPercent: hp.max > 0 ? Math.round(Math.max(0, Math.min(1, hp.current / hp.max)) * 100) : null,
  };
}

/** Aplica a visibilidade de PV da campanha ao que um membro vê de um personagem. */
export function redactPartyMember(member: PartyMember, viewer: { userId: string; isGm: boolean }, visibility: 'numbers' | 'bar' | 'hidden'): PartyMember {
  if (viewer.isGm || viewer.userId === member.ownerId || visibility === 'numbers') return member;
  if (visibility === 'bar') return { ...member, hp: null };
  return { ...member, hp: null, hpPercent: null };
}
