import { describe, expect, it } from 'vitest';
import { redactPartyMember, type PartyMember } from '../src/sheets/party.js';

const lyra: PartyMember = { sheetId: 's1', ownerId: 'dona', name: 'Lyra', summary: null, ac: 13, hp: { current: 9, max: 22 }, hpPercent: 41 };
const player = { userId: 'outro', isGm: false };

describe('redactPartyMember', () => {
  it('mestre e dona da ficha sempre veem o número', () => {
    expect(redactPartyMember(lyra, { userId: 'gm', isGm: true }, 'hidden')).toEqual(lyra);
    expect(redactPartyMember(lyra, { userId: 'dona', isGm: false }, 'hidden')).toEqual(lyra);
  });

  it('numbers mostra tudo; bar só o percentual; hidden nada', () => {
    expect(redactPartyMember(lyra, player, 'numbers')).toEqual(lyra);
    expect(redactPartyMember(lyra, player, 'bar')).toEqual({ ...lyra, hp: null });
    expect(redactPartyMember(lyra, player, 'hidden')).toEqual({ ...lyra, hp: null, hpPercent: null });
  });
});
