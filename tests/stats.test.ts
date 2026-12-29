import { describe, expect, it } from 'vitest';
import { matchStats } from '@/battle/stats';
import type { State, Turn } from '@/battle/rules/types';

const body = (hp: number) => ({ hp }), st = (over: number, a: number, b: number) => ({ over, f: [body(a), body(b)] }) as unknown as State;
const hit = (a: number, dmg: number) => ({ k: 'hit', a, b: 1 - a, dmg, m: { name: 'x' } });
const turn = (beats: unknown[], from: State) => ({ beats, mv: [{ name: 'p' }, { name: 'q' }], from }) as unknown as Turn & { from: State };

describe('matchStats', () => {
  it('sums damage and blows per seat and finds the best single-turn combo', () => {
    const s0 = st(0, 100, 100), T = [turn([hit(0, 10), hit(0, 5), hit(1, 7)], s0), turn([hit(0, 8)], s0)];
    const m = matchStats(T, st(0, 93, 70), 12.34);
    expect(m.damageDealt).toEqual([23, 7]); expect(m.hitsLanded).toEqual([3, 1]); expect(m.maxCombo).toEqual([2, 1]);
    expect(m.durationSec).toBe(12.3); expect(m.perfect).toBe(false);
  });
  it('is perfect only when the winner never lost health', () => {
    const s0 = st(0, 100, 100), T = [turn([hit(0, 100)], s0)];
    expect(matchStats(T, st(1, 100, 0), 5).perfect).toBe(true);
    expect(matchStats(T, st(1, 90, 0), 5).perfect).toBe(false);
    expect(matchStats(T, st(3, 0, 0), 5).perfect).toBe(false);
    expect(matchStats([], null, 0).hitsLanded).toEqual([0, 0]);
  });
});
