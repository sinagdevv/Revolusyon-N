import type { Cat } from '@/battle/rules/types';

/** The five categories of the first wheel, where they sit (degrees, 0 = right, counter-clockwise) and what they are called. */
export type WheelCat = Exclude<Cat, 'Control'>;
export interface CatMeta { cat: WheelCat; label: string; angle: number; color: string; key: string }
/**        ATTACK
 *   DEFENSE      SPECIAL
 *   MOVEMENT      SUPER      */
export const CATS: CatMeta[] = [
  { cat: 'Attack', label: 'Attack', angle: 90, color: '#e2432f', key: '1' },
  { cat: 'Special', label: 'Special', angle: 18, color: '#9a63f0', key: '2' },
  { cat: 'Super', label: 'Super', angle: -54, color: '#f2b21c', key: '3' },
  { cat: 'Movement', label: 'Movement', angle: -126, color: '#19b3a3', key: '4' },
  { cat: 'Defense', label: 'Defense', angle: 162, color: '#2f6fe0', key: '5' },
];
export const catMeta = (c: WheelCat) => CATS.find(m => m.cat === c)!;

export const norm = (a: number) => ((a % 360) + 360) % 360;
/** Where the segments of a wheel with `n` equal slices are centred. Odd counts start at the top; even counts are turned half a slice so none straddles the top. Clockwise from there. */
export function centers(n: number): number[] { const step = 360 / n, off = n % 2 ? 0 : step / 2; return Array.from({ length: n }, (_, k) => norm(90 - k * step - off)); }
/** the shortest turn between two angles, 0 to 180 */
export const apart = (a: number, b: number) => { const d = Math.abs(norm(a) - norm(b)); return d > 180 ? 360 - d : d; };
export const nearest = (angle: number, at: number[]) => at.reduce((best, c, i) => apart(angle, c) < apart(angle, at[best]) ? i : best, 0);

/** the angle of a pointer offset from the wheel's centre (screen y points down) */
export const angleOf = (dx: number, dy: number) => norm(Math.atan2(-dy, dx) * 180 / Math.PI);

export interface Ring { inner: number; outer: number }
/**
 * Which segment a pointer is over, or null (in the middle, or well outside). `current` is kept until the pointer is clearly
 * inside a neighbour, by `margin` degrees: a wobbling hand does not make the highlight flicker on a boundary.
 */
export function hover(dx: number, dy: number, at: number[], ring: Ring, current: number | null, margin = 7): number | null {
  const r = Math.hypot(dx, dy); if (r < ring.inner || r > ring.outer * 1.3 || !at.length) return null;
  if (at.length === 1) return 0;
  const a = angleOf(dx, dy), half = 180 / at.length;
  if (current !== null && current < at.length && apart(a, at[current]) <= half + margin) return current;
  return nearest(a, at);
}
/** a direction key or stick pushed towards `angle`: the segment that lies that way; on a tie, the one closer to where the highlight already is */
export function toward(angle: number, at: number[], current: number | null): number {
  let best = 0, score = 1e9;
  at.forEach((c, i) => { const s = apart(angle, c) + (current !== null ? apart(c, at[current]) * .001 : 0); if (s < score) { score = s; best = i; } });
  return best;
}
/** step round the ring, wrapping */
export const around = (i: number | null, d: number, n: number) => i === null ? (d > 0 ? 0 : n - 1) : (i + d + n) % n;
/** an analog stick (x right, y down as the Gamepad API reports it): null inside the dead zone, otherwise the angle it points to */
export function stick(x: number, y: number, dead = .38): number | null { return Math.hypot(x, y) < dead ? null : angleOf(x, y); }
/** a number key picks the n-th item directly (1-based), or nothing */
export const byNumber = (key: string, n: number) => { const k = +key; return Number.isInteger(k) && k >= 1 && k <= n ? k - 1 : null; };

/** SVG path of one slice of a ring. `gap` is the space left between neighbours, in degrees. */
export function slice(centre: number, width: number, ring: Ring, gap = 2.4): string {
  const p = (r: number, a: number) => `${(r * Math.cos(a * Math.PI / 180)).toFixed(2)} ${(-r * Math.sin(a * Math.PI / 180)).toFixed(2)}`;
  if (width >= 359) return `M ${ring.outer} 0 A ${ring.outer} ${ring.outer} 0 1 0 ${-ring.outer} 0 A ${ring.outer} ${ring.outer} 0 1 0 ${ring.outer} 0 Z M ${ring.inner} 0 A ${ring.inner} ${ring.inner} 0 1 1 ${-ring.inner} 0 A ${ring.inner} ${ring.inner} 0 1 1 ${ring.inner} 0 Z`;
  const a0 = centre - width / 2 + gap / 2, a1 = centre + width / 2 - gap / 2, big = a1 - a0 > 180 ? 1 : 0;
  return `M ${p(ring.outer, a0)} A ${ring.outer} ${ring.outer} 0 ${big} 0 ${p(ring.outer, a1)} L ${p(ring.inner, a1)} A ${ring.inner} ${ring.inner} 0 ${big} 1 ${p(ring.inner, a0)} Z`;
}

/** Input hygiene: a confirmation right after a selection, or a click that lands in the middle of a transition, is ignored. */
export class Guard {
  private sel = -1e9; private moved = -1e9;
  constructor(readonly doubleMs = 240, readonly transitionMs = 90) {}
  /** a skill was just prepared */
  selected(now: number) { this.sel = now; }
  /** the wheel just changed level */
  changed(now: number) { this.moved = now; }
  /** may the player confirm (lock in) now? Not within `doubleMs` of selecting. */
  canConfirm(now: number) { return now - this.sel >= this.doubleMs; }
  /** may a click or press act now? Not within `transitionMs` of a level change. */
  canAct(now: number) { return now - this.moved >= this.transitionMs; }
}
/** keyboard repeat: the first press counts, then one step every `every` ms while held */
export class Repeat {
  private last = -1e9;
  constructor(readonly every = 110) {}
  ok(now: number, repeating: boolean) { if (!repeating || now - this.last >= this.every) { this.last = now; return true; } return false; }
}
