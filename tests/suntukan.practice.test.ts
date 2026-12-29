import { describe, expect, it } from 'vitest';
import { KEY, fresh, free, step } from '@/suntukan/sim';
import { matchStats, newTally } from '@/suntukan/stats';

describe('matchStats', () => {
  it('reports perfect only for a winner who took no damage', () => {
    const T: [ReturnType<typeof newTally>, ReturnType<typeof newTally>] = [newTally(), newTally()]; T[0].damage = 120; T[0].landed = 9;
    expect(matchStats(T, 3600, 0)).toMatchObject({ perfect: true, durationSec: 60, hitsLanded: [9, 0] });
    expect(matchStats(T, 3600, 1).perfect).toBe(false); expect(matchStats(T, 3600, null).perfect).toBe(false);
  });
});

// Practice: the sim runs with S.free. Whatever lands, nobody is K.O.'d, the round never ends, and the dummy ends up standing at full health.
describe('practice never K.O.s', () => {
  for (const hp of [20, 1]) for (const btn of ['heavy', 'light'] as const) it(`dummy at ${hp} HP hit by ${btn} gets back up healthy`, () => {
    const S = fresh('suga-roll', 'marites'); S.free = true; S.f[0].x = -.6; S.f[1].x = .6; S.f[1].hp = hp;
    const seen = new Set<string>(); for (let t = 0; t < 400; t++) { step(S, [t % 40 === 2 ? KEY[btn] : 0, 0]); seen.add(S.f[1].st); expect(S.over).toBe(0); expect(S.f[1].st).not.toBe('ko'); }
    for (let t = 0; t < 180; t++) step(S, [0, 0]);
    expect(seen.has('hit') || seen.has('fly'), [...seen].join()).toBe(true); expect(S.over).toBe(0); expect(free(S.f[1])).toBe(true); expect(S.f[1].hp).toBeGreaterThanOrEqual(40);
  });
  it('a lethal blow on a flying dummy does not leave it in ko', () => {
    const S = fresh('suga-roll', 'marites'); S.free = true; S.f[0].x = -.6; S.f[1].x = .6;
    for (let t = 0; t < 300; t++) { if (t === 5) S.f[1].hp = 1; step(S, [t % 30 === 2 ? KEY.heavy : 0, 0]); }
    for (let t = 0; t < 200; t++) step(S, [0, 0]);
    expect(free(S.f[1])).toBe(true); expect(S.f[1].hp).toBeGreaterThan(0);
  });
});
