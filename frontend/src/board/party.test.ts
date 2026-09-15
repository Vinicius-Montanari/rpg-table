import { describe, expect, it } from 'vitest';
import { withLiveHp } from './party';
import type { PartyMember } from '../types';

const lyra: PartyMember = { sheetId: 's1', ownerId: 'u1', name: 'Lyra', summary: null, ac: 13, hp: { current: 18, max: 22 }, hpPercent: 82 };

describe('withLiveHp', () => {
  it('aplica o PV que chegou pelo socket, inclusive redigido', () => {
    expect(withLiveHp([lyra], { s1: { hp: { current: 11, max: 22 }, hpPercent: 50 } })[0]).toMatchObject({ hp: { current: 11, max: 22 }, hpPercent: 50 });
    expect(withLiveHp([lyra], { s1: { hp: null, hpPercent: 50 } })[0]).toMatchObject({ hp: null, hpPercent: 50 });
  });

  it('mantém o resumo quando não há PV ao vivo', () => {
    expect(withLiveHp([lyra], {})[0]).toBe(lyra);
  });
});
