import type { HpStat, PartyMember } from '../types';

/** Sobrepõe o PV recebido em tempo real (sheet_stat_updated) ao resumo do grupo. */
export function withLiveHp(party: PartyMember[], hpBars: Record<string, HpStat>): PartyMember[] {
  return party.map((member) => {
    const live = hpBars[member.sheetId];
    if (!live) return member;
    const hpPercent = live.max > 0 ? Math.round(Math.max(0, Math.min(1, live.current / live.max)) * 100) : null;
    return { ...member, hp: member.hp ? live : null, hpPercent };
  });
}
