import { describe, expect, it } from 'vitest';
import { shakeGain } from '@/battle/show/fx';

describe('shakeGain', () => {
  it('is the slider, clamped, and 1 when the setting is missing', () => {
    expect(shakeGain({})).toBe(1);
    expect(shakeGain({ shake: .4 })).toBe(.4);
    expect(shakeGain({ shake: 3 })).toBe(1);
    expect(shakeGain({ shake: -1 })).toBe(0);
  });
  it('is zero under reduced motion whatever the slider says', () => { expect(shakeGain({ reducedMotion: true, shake: 1 })).toBe(0); });
});
