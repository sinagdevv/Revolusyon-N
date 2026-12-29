import { describe, expect, it } from 'vitest';
import { DEFAULTS, migrate } from '@/state/settings';
import { PRESETS, presetPatch, resolvePreset } from '@/ui/settings/presets';

describe('settings migration', () => {
  it('defaults to auto / 60fps', () => { expect(DEFAULTS.preset).toBe('auto'); expect(DEFAULTS.fpsCap).toBe(60); });
  it('keeps v2 fields', () => { expect(migrate({ master: .3, shake: .5, quality: 'low' }, 2)).toMatchObject({ master: .3, shake: .5, quality: 'low' }); });
  it('repairs bad values', () => { expect(migrate({ preset: 'x', fpsCap: 99, crowd: 4, post: 'y' }, 2)).toEqual({}); });
  it('keeps valid new values', () => { expect(migrate({ preset: 'low', fpsCap: 0, crowd: .5, post: false }, 2)).toEqual({ preset: 'low', fpsCap: 0, crowd: .5, post: false }); });
  it('still migrates v1 audio', () => { expect(migrate({ effects: .5, music: .4 }, 1)).toMatchObject({ combat: .5, ambience: .4 }); });
});
describe('presets', () => {
  it('low is cheaper than ultra', () => { const l = resolvePreset('low'), u = resolvePreset('ultra'); expect(l.scale).toBeLessThan(u.scale); expect(l.particles).toBeLessThan(u.particles); expect(l.crowd).toBeLessThan(u.crowd); expect(l.shadows).toBe(false); expect(l.post).toBe(false); });
  it('every preset writes its name and a valid scale', () => { for (const p of ['auto', ...PRESETS] as const) { const x = presetPatch(p); expect(x.preset).toBe(p); expect(x.scale).toBeGreaterThanOrEqual(.5); expect(x.scale).toBeLessThanOrEqual(1); } });
});
