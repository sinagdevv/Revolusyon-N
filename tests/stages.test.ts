import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolve } from '@/battle/rules/rules';
import { stageDef, STAGE_IDS } from '@/engine/scenes/stages';
import { latest } from '@/engine/scenes/stages/latest';
import { checkKeys, sample } from '@/engine/scenes/stages/preview';
import type { PreviewKey } from '@/engine/scenes/stages/types';
import { ARENAS } from '@/state/match';

describe('stage registry', () => {
  it('has a StageDef for every arena, in the same order as the UI list', () => { expect(STAGE_IDS.sort()).toEqual(ARENAS.map(a => a.id).sort()); });
  for (const a of ARENAS) it(`${a.id}: text, thumbnail and preview loop are valid`, async () => {
    const d = await stageDef(a.id);
    expect(d.id).toBe(a.id); expect([d.name, d.location, d.time]).toEqual([a.name, a.location, a.time]); expect(d.weather).toBe(a.weather);
    for (const s of [d.name, d.location, d.time, d.ambience, d.thumbnail]) expect(s.trim().length).toBeGreaterThan(0);
    expect(d.thumbnail).toBe(`/stages/${a.id}.webp`);
    expect(existsSync(`public${d.thumbnail}`), 'webp thumbnail').toBe(true); expect(existsSync(`public/stages/${a.id}.jpg`), 'jpg fallback').toBe(true);
    expect(checkKeys(d.preview)).toBeNull(); expect(typeof d.build).toBe('function');
  });
});

const keys: PreviewKey[] = [
  { t: 0, eye: [0, 1, 9], aim: [0, 2, -5], fov: 50 }, { t: 3, eye: [4, 2, 8], aim: [1, 2, -5], fov: 48 }, { t: 7, eye: [-3, 1.5, 7], aim: [0, 2, -5], fov: 52 }, { t: 10, eye: [0, 1, 9], aim: [0, 2, -5], fov: 50 },
];
describe('preview sampler', () => {
  it('is seamless: position and velocity match across the wrap', () => {
    const e = 1e-4, at = (t: number) => sample(keys, t).eye.slice(), a = at(10 - e), b = at(0), c = at(e), v0 = a.map((x, i) => (b[i] - x) / e), v1 = c.map((x, i) => (x - b[i]) / e);
    a.forEach((x, i) => expect(Math.abs(x - b[i])).toBeLessThan(1e-3)); v0.forEach((x, i) => expect(Math.abs(x - v1[i])).toBeLessThan(.05)); expect(sample(keys, 10).eye).toEqual(sample(keys, 0).eye); expect(sample(keys, 23).fov).toBeCloseTo(sample(keys, 3).fov);
  });
  it('hits every key exactly and never produces NaN', () => {
    for (const k of keys) expect(sample(keys, k.t % 10).eye.map(v => +v.toFixed(6))).toEqual(k.eye.map(v => +v.toFixed(6)));
    for (let t = -5; t < 40; t += .037) { const s = sample(keys, t); expect([...s.eye, ...s.aim, s.fov].every(Number.isFinite)).toBe(true); }
  });
  it('rejects broken loops', () => {
    expect(checkKeys(keys)).toBeNull(); expect(checkKeys(keys.slice(0, 3))).toMatch(/at least 4/); expect(checkKeys([...keys.slice(0, 3), { ...keys[3], fov: 40 }])).toMatch(/repeat the first/);
    expect(checkKeys([keys[0], keys[2], keys[1], keys[3]])).toMatch(/not after/); expect(checkKeys(keys.map(k => ({ ...k, t: k.t * .5 })))).toMatch(/loop is/); expect(checkKeys([{ ...keys[0], eye: [NaN, 0, 0] }, ...keys.slice(1)])).toMatch(/non-finite/);
  });
  it('time is monotonic along the keys of every registered stage', async () => { for (const id of STAGE_IDS) { const d = await stageDef(id); d.preview.forEach((k, i) => i && expect(k.t).toBeGreaterThan(d.preview[i - 1].t)); } });
});

describe('stale request helper', () => {
  it('only the newest request is live', () => {
    const l = latest(), a = l.begin(), b = l.begin(); expect(l.live(a)).toBe(false); expect(l.live(b)).toBe(true); const c = l.begin(); expect(l.live(b)).toBe(false); expect(l.live(c)).toBe(true);
  });
  it('drops results that finish out of order', async () => {
    const l = latest(), shown: string[] = [], load = (id: string, ms: number) => { const t = l.begin(); return new Promise<void>(r => setTimeout(r, ms)).then(() => { if (l.live(t)) shown.push(id); }); };
    await Promise.all([load('slow', 30), load('fast', 5), load('newest', 15)]); expect(shown).toEqual(['newest']);
  });
});

describe('stages are cosmetic', () => {
  it('resolve() takes only the state and the two choices, so no stage can reach combat', () => { expect(resolve.length).toBe(2); });
  it('rules.ts never imports an engine, scene or stage module', () => { const src = readFileSync('src/battle/rules/rules.ts', 'utf8'); expect(src).not.toMatch(/from '[^']*(engine|scenes|stages|state\/match)[^']*'/); expect(src).not.toMatch(/\bArenaId\b/); });
});
