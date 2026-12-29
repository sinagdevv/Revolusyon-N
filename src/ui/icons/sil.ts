/**
 * Luminous-silhouette helpers. The tile filter maps luminance to the fighter's colour ramp, so: paper = near-white lit mass,
 * c1 = shaded half, c2 = deep shade, ink = cut lines / negative space. No outlines: shapes are separated by cuts.
 */
import type { Tone } from './parts';
const r1 = (n: number) => Math.round(n * 10) / 10;
export { at, spark } from './parts';
/** filled shape */
export const F = (d: string, f: Tone = 'paper', o = '') => `<path d="${d}" fill="var(--${f})" ${o}/>`;
/** circle / ellipse */
export const O = (cx: number, cy: number, rx: number, ry = rx, f: Tone = 'paper', o = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--${f})" ${o}/>`;
/** cut line (negative space) */
export const K = (d: string, w = 1.8) => `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** thick round-capped stroke */
export const ST = (d: string, w = 4, f: Tone = 'paper', o = '') => `<path d="${d}" fill="none" stroke="var(--${f})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
/** placed drawing */
export const G = (inner: string, x = 0, y = 0, s = 1, rot = 0, o = '') => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}${s !== 1 ? ` scale(${s})` : ''}" ${o}>${inner}</g>`;
/** faded copy */
export const GH = (inner: string, x: number, y: number, s = 1, rot = 0, a = 0.35) => G(inner, x, y, s, rot, `opacity="${a}"`);
/** painted sweeping arc: tapered crescent (degrees, clockwise from +x) */
export const SW = (cx: number, cy: number, rad: number, a0: number, a1: number, t = 5, f: Tone = 'paper') => {
  const d = Math.PI / 180, m = (a0 + a1) / 2 * d, p = (a: number, q: number) => `${r1(cx + q * Math.cos(a))} ${r1(cy + q * Math.sin(a))}`;
  return F(`M${p(a0 * d, rad)}A${rad} ${rad} 0 0 1 ${p(a1 * d, rad)}Q${p(m, rad - t * 2)} ${p(a0 * d, rad)}Z`, f);
};
/** angular shard / debris */
export const SH = (x: number, y: number, s = 1, rot = 0, f: Tone = 'paper') => G(F('M0-4L2 0 0 6-2 0Z', f), x, y, s, rot);
/** spiky burst without outline */
export const BU = (cx: number, cy: number, r1_: number, r2: number, n = 9, f: Tone = 'paper', rot = 0) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r1_ : r2; d += (i ? 'L' : 'M') + r1(cx + q * Math.cos(a)) + ' ' + r1(cy + q * Math.sin(a)); }
  return F(d + 'Z', f);
};
/** arc path (degrees, clockwise from +x) */
export const AR = (cx: number, cy: number, rad: number, a0: number, a1: number) => {
  const d = Math.PI / 180, p = (a: number) => `${r1(cx + rad * Math.cos(a * d))} ${r1(cy + rad * Math.sin(a * d))}`;
  return `M${p(a0)}A${rad} ${rad} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${p(a1)}`;
};
/** head and shoulders */
export const bust = (tone: Tone = 'paper') => F('M-15 18Q-15 3 0 3T15 18Z', tone) + O(0, -7, 7, 7.5, tone) + F('M-7-9Q-6-17 0-16T7-9Q3-12-7-9Z', 'ink') + K('M-2 3V8', 1.2);
/** chevron streaks pointing in a direction (deg) */
export const CHEV = (x: number, y: number, deg: number, n = 2, s = 1, f: Tone = 'paper') => G(Array.from({ length: n }, (_, i) => ST(`M${-4 - i * 7} -6L${-i * 7} 0 ${-4 - i * 7} 6`, 3, f)).join(''), x, y, s, deg);

/* ---- shared Tomas silhouettes (origin = middle) ---- */
/** monoblock chair, 3/4 front. lit left, shaded right half */
export const chairS = () =>
  F('M-10-19Q-10-22-6-22H0V-4H-8Z') + F('M0-22H6Q10-22 10-19L8-4H0Z', 'c1') + K('M-4-18V-8M0-18V-8M4-18V-8', 2.2) +
  F('M-13-3H0V7H-17Z') + F('M0-3H13L17 7H0Z', 'c1') + K('M-13-3.5H13', 1.2) +
  F('M-15 9H-11L-13 22H-16Z') + F('M11 9H15L16 22H13Z', 'c1') + F('M-8 8H-5L-6 19H-8Z', 'c2') + F('M5 8H8L8 19H6Z', 'c2');
/** beer bottle upright. lit left, liquid below */
export const bottleS = () =>
  F('M-8-4Q-8-9-4-12V-22H0V20H-3Q-8 20-8 15Z') + F('M0-22H4V-12Q8-9 8-4V15Q8 20 3 20H0Z', 'c1') +
  F('M-8 6Q-3 3 0 6T8 5V15Q8 20 3 20H-3Q-8 20-8 15Z', 'c2') + F('M-4.5-26H4.5V-22H-4.5Z', 'paper') + K('M-8-1H8M-8 11H8', 1.6) + K('M-5-16V-24', 1.2);
/** person silhouette, upright, origin at middle (head top -23, feet 24) */
export const person = (o: { arm1?: string; arm2?: string; legs?: string; head?: string } = {}) =>
  (o.legs ?? F('M-6 5H-1L-3 24H-8Z') + F('M1 5H6L9 24H4Z', 'c1')) +
  F('M-7-12H7L6 7H-6Z') + F('M1-12H7L6 7H1Z', 'c1') + K('M-6 2H6', 1.4) +
  (o.arm1 ?? F('M-7-11L-13 1-10 3-5-6Z')) + (o.arm2 ?? F('M7-11L13 1 10 3 5-6Z', 'c1')) +
  (o.head ?? (O(0, -18, 5.5) + F('M-5.5-19Q-5-25 0-24T5.5-19Q2-22-5.5-19Z', 'ink') + F('M1-23Q5.5-22 5.5-17Q4-14 3-13Q4-19 1-23Z', 'c1')));
/** fist (origin = centre), pointing up */
export const fist = () =>
  F('M-7-5Q-7-8-3-8H4Q8-8 8-4V5Q8 9 3 9H-3Q-7 9-7 5Z') + K('M-7-1H8M-7 3H8', 1.3) + F('M-9-2Q-12-2-11 3L-7 6Z', 'c1') + F('M2-8H8V9H3Z', 'c1', 'opacity=".5"');
export const hand = () =>
  F('M-6-1Q-6-6 0-6T6-1V6Q6 11 0 11T-6 6Z') + ST('M-4-4L-6-14M-1-6L-1-17M2-6L4-16M5-3L9-12', 3.2) + ST('M-6 4L-13-1', 3.4) + K('M-6 4H6', 1.2);
