import { describe, expect, it } from 'vitest';
import { AutoQuality, resolvePreset } from '@/engine/perf/quality';

const run = (q: AutoQuality, ms: number, seconds: number) => { const drops: string[] = []; for (let t = 0; t < seconds * 1000; t += ms) { const d = q.frame(ms); if (d) drops.push(d); } return drops; };

describe('resolvePreset', () => {
  it('orders the tiers and treats auto as high', () => {
    expect(resolvePreset('low').scale).toBeLessThan(resolvePreset('medium').scale);
    expect(resolvePreset('low').shadows).toBe(false);
    expect(resolvePreset('auto')).toEqual(resolvePreset('high'));
    expect(resolvePreset(undefined)).toEqual(resolvePreset('high'));
  });
});

describe('AutoQuality', () => {
  it('stays put on a fast machine', () => { expect(run(new AutoQuality(), 8, 60)).toEqual([]); });
  it('ignores a hitch and a hidden tab', () => {
    const q = new AutoQuality(); run(q, 8, 5); expect(q.frame(400)).toBeNull(); expect(q.frame(90)).toBeNull(); expect(run(q, 8, 20)).toEqual([]);
  });
  it('drops one rung at a time under sustained slowness, with a cooldown between', () => {
    const q = new AutoQuality(), drops = run(q, 40, 60);
    expect(drops).toEqual(['medium', 'low']);   // never skips a rung; stops at the bottom
    expect(q.frame(40)).toBeNull();
  });
  it('does not drop twice inside the cooldown', () => {
    const q = new AutoQuality(); expect(run(q, 40, 7).length).toBe(1);
  });
  it('never climbs back by itself, so it cannot oscillate', () => {
    const q = new AutoQuality(); run(q, 40, 20); const r = q.rung; run(q, 6, 120); expect(q.rung).toBe(r);
  });
  it('reset follows a preset the player picked', () => { const q = new AutoQuality(); run(q, 40, 20); q.reset('ultra'); expect(q.tier).toBe('ultra'); });
});
