import { describe, expect, it } from 'vitest';
import { padStep, wrap } from '@/ui/stages/nav';

const pad = (down: number[] = [], ax = 0) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })), axes: [ax, 0] }) as unknown as Gamepad;
describe('stage select input', () => {
  it('wraps both ways', () => { expect([wrap(0, -1, 7), wrap(6, 1, 7), wrap(3, 2, 7)]).toEqual([6, 0, 5]); });
  it('fires once per press, repeats a held stick, and maps A/B/bumpers', () => {
    const h: Record<string, number> = {};
    expect(padStep(pad([15]), h, 0)).toEqual([1]); expect(padStep(pad([15]), h, 100)).toEqual([]); expect(padStep(pad([15]), h, 300)).toEqual([1]); expect(padStep(pad(), h, 400)).toEqual([]);
    expect(padStep(pad([5]), h, 500)).toEqual([1]); expect(padStep(pad([4]), h, 600)).toEqual([-1]); expect(padStep(pad([0]), h, 700)).toEqual(['ok']); expect(padStep(pad([1]), h, 800)).toEqual(['back']); expect(padStep(pad([], -.9), h, 900)).toEqual([-1]);
  });
});
