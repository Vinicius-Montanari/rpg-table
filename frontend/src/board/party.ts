import type { LiveHp, PartyMember } from '../types';

/** Sobrepõe o PV recebido em tempo real (já redigido pelo servidor) ao resumo do grupo. */
export function withLiveHp(party: PartyMember[], live: Record<string, LiveHp>): PartyMember[] {
  return party.map((member) => {
    const update = live[member.sheetId];
    return update ? { ...member, hp: update.hp, hpPercent: update.hpPercent } : member;
  });
}
