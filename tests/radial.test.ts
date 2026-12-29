import { describe, expect, it } from 'vitest';
import { angleOf, apart, around, byNumber, CATS, centers, Guard, hover, nearest, Repeat, slice, stick, toward } from '@/ui/radial/model';

const ring = { inner: 90, outer: 190 };
const at = (deg: number, r = 150) => [r * Math.cos(deg * Math.PI / 180), -r * Math.sin(deg * Math.PI / 180)] as const;

describe('radial geometry', () => {
  it('lays the five categories out as the design sketch', () => {
    const by = Object.fromEntries(CATS.map(c => [c.cat, c.angle]));
    expect(by.Attack).toBe(90); expect(by.Defense).toBeGreaterThan(90); expect(by.Special).toBeLessThan(90); expect(by.Special).toBeGreaterThan(0);
    expect(by.Movement).toBeLessThan(-90); expect(by.Super).toBeGreaterThan(-90); expect(by.Super).toBeLessThan(0);
    expect(new Set(CATS.map(c => c.color)).size).toBe(5); expect(CATS.map(c => c.key)).toEqual(['1', '2', '3', '4', '5']);
  });
  it('centres any number of segments evenly, odd counts from the top, even counts off it', () => {
    for (let n = 2; n <= 9; n++) { const c = centers(n); expect(c).toHaveLength(n); for (let i = 0; i < n; i++) expect(apart(c[i], c[(i + 1) % n])).toBeCloseTo(360 / n, 6); }
    expect(centers(1)).toEqual([90]); expect(centers(5)[0]).toBe(90); expect(centers(3)[0]).toBe(90); expect(centers(4).every(a => a % 90 !== 0)).toBe(true);
  });
  it('turns a pointer offset into the right segment, and ignores the middle', () => {
    const c = centers(5);
    expect(hover(0, -150, c, ring, null)).toBe(0);        // straight up
    expect(hover(0, 20, c, ring, null)).toBeNull();       // the information area
    expect(hover(0, -400, c, ring, null)).toBeNull();     // far outside
    expect(hover(150, 0, c, ring, null)).toBe(nearest(0, c));
    expect(hover(10, 150, [90], ring, null)).toBe(0);     // one skill owns the whole ring
  });
  it('keeps the current segment near a boundary (hysteresis) and changes once clearly across', () => {
    const c = centers(4);   // the boundary between the segments at 45 and -45 degrees is at 0
    const a = hover(...at(3), c, ring, null), b = hover(...at(-3), c, ring, null); expect(a).not.toBe(b);
    expect(hover(...at(-3), c, ring, a)).toBe(a);        // 3 degrees over: stays
    expect(hover(...at(-20), c, ring, a)).toBe(b);       // 20 degrees over: moves
  });
  it('snaps directions and steps round the ring', () => {
    const c = CATS.map(m => m.angle);
    expect(CATS[toward(90, c, null)].cat).toBe('Attack'); expect(CATS[toward(180, c, null)].cat).toBe('Defense'); expect(CATS[toward(0, c, null)].cat).toBe('Special');
    expect(around(null, 1, 5)).toBe(0); expect(around(null, -1, 5)).toBe(4); expect(around(4, 1, 5)).toBe(0); expect(around(0, -1, 5)).toBe(4);
    expect(angleOf(0, -1)).toBeCloseTo(90); expect(angleOf(1, 0)).toBeCloseTo(0); expect(angleOf(-1, 0)).toBeCloseTo(180);
  });
  it('treats a small stick movement as nothing, a large one as a direction (stick up is negative y)', () => {
    expect(stick(.1, -.1)).toBeNull(); expect(stick(0, -1)).toBeCloseTo(90); expect(stick(1, 0)).toBeCloseTo(0); expect(stick(0, 1)).toBeCloseTo(270);
  });
  it('maps number keys to items 1..n only', () => { expect(byNumber('1', 5)).toBe(0); expect(byNumber('5', 5)).toBe(4); expect(byNumber('6', 5)).toBeNull(); expect(byNumber('0', 5)).toBeNull(); expect(byNumber('a', 5)).toBeNull(); });
  it('draws a closed slice path, and a full ring for a single skill', () => { expect(slice(90, 72, ring)).toMatch(/^M .* Z$/); expect(slice(90, 360, ring)).toContain('A'); });
});
describe('input protection', () => {
  it('ignores a confirm that comes straight after a selection, accepts it later', () => { const g = new Guard(); g.selected(1000); expect(g.canConfirm(1100)).toBe(false); expect(g.canConfirm(1300)).toBe(true); });
  it('ignores clicks during a level change', () => { const g = new Guard(); g.changed(500); expect(g.canAct(540)).toBe(false); expect(g.canAct(600)).toBe(true); });
  it('lets a held key repeat only at the set pace', () => { const r = new Repeat(100); expect(r.ok(0, false)).toBe(true); expect(r.ok(30, true)).toBe(false); expect(r.ok(120, true)).toBe(true); expect(r.ok(150, true)).toBe(false); });
});
