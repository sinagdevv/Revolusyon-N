/**
 * Painted primitives for the skill icons. Everything is a string of SVG drawn around (0,0) in a +-18 box,
 * then placed with at(). Colours only through var(--ink|c1|c2|paper|hot).
 * Look: thick ink outline, flat fill, one flat shadow wedge, one or two cream brush highlights.
 */
export type Tone = 'ink' | 'c1' | 'c2' | 'paper' | 'hot';
const r = (n: number) => Math.round(n * 10) / 10;
const OL = 'stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const OLW = (w: number) => `stroke="var(--ink)" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const OLN = 'stroke="var(--ink)" stroke-linejoin="round" stroke-linecap="round"';
/** shape attributes: an override in o (stroke-width, fill) replaces the default instead of duplicating it */
const at2 = (f: string, o: string) => `${o} ${/fill=/.test(o) ? '' : `fill="var(--${f})"`} ${/stroke-width/.test(o) ? OLN : OL}`;
const NOFILL = 'fill="none"';

/** place a drawing: translate, rotate (degrees), scale */
export const at = (inner: string, x = 32, y = 32, s = 1, rot = 0) =>
  `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;
/** outlined filled path */
export const P = (d: string, f: Tone = 'c1', o = '') => `<path d="${d}" ${at2(f, o)}/>`;
export const E = (cx: number, cy: number, rx: number, ry: number, f: Tone = 'c1', o = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${at2(f, o)}/>`;
export const C = (cx: number, cy: number, rr: number, f: Tone = 'c1', o = '') => E(cx, cy, rr, rr, f, o);
export const R = (x: number, y: number, w: number, h: number, f: Tone = 'c1', rx = 2, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${at2(f, o)}/>`;
/** outline only */
export const RO = (x: number, y: number, w: number, h: number, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${NOFILL} ${OL}/>`;
/** cream angular brush highlight */
export const H = (d: string, w = 1.9) => `<path d="${d}" ${NOFILL} stroke="var(--paper)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** flat shadow wedge */
export const S = (d: string, a = 0.32) => `<path d="${d}" fill="var(--ink)" opacity="${a}"/>`;
/** thick ink-outlined stroke (limbs, rods, handles) */
export const L = (d: string, w = 4, f: Tone = 'c1') =>
  `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="${w + 2.8}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" ${NOFILL} stroke="var(--${f})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** plain coloured line, no outline */
export const T = (d: string, f: Tone = 'ink', w = 1.6) => `<path d="${d}" ${NOFILL} stroke="var(--${f})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ---------- marks: motion, impact, arrows ---------- */
const pol = (cx: number, cy: number, rr: number, a: number) => `${r(cx + rr * Math.cos(a))} ${r(cy + rr * Math.sin(a))}`;
/** brush swoosh: tapered crescent along an arc (angles in degrees, clockwise from +x) */
export const swoosh = (cx: number, cy: number, rad: number, a0: number, a1: number, t = 4, f: Tone = 'hot') => {
  const d = Math.PI / 180, m = (a0 + a1) / 2 * d;
  return `<path d="M${pol(cx, cy, rad, a0 * d)} A${rad} ${rad} 0 0 1 ${pol(cx, cy, rad, a1 * d)} Q${pol(cx, cy, rad - t * 2, m)} ${pol(cx, cy, rad, a0 * d)}Z" fill="var(--${f})" ${OLW(2)}/>`;
};
/** spiky burst */
export const star = (cx: number, cy: number, r1: number, r2: number, n = 8, f: Tone = 'hot', rot = 0) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) d += (i ? 'L' : 'M') + pol(cx, cy, i % 2 ? r1 : r2, rot + (i * Math.PI) / n);
  return `<path d="${d}Z" fill="var(--${f})" ${OLW(2.2)}/>`;
};
export const hit = (x = 0, y = 0, s = 1) => at(star(0, 0, 4, 11, 8, 'hot') + star(0, 0, 2, 5.5, 8, 'paper', 0.2), x, y, s);
export const bolt = (f: Tone = 'hot') => P('M3-18L-9 2H-1L-4 18 10-5H2Z', f);
export const spark = (x: number, y: number, s = 1, f: Tone = 'paper') =>
  at(`<path d="M0-5 1.2-1.2 5 0 1.2 1.2 0 5-1.2 1.2-5 0-1.2-1.2Z" fill="var(--${f})" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="round"/>`, x, y, s);
/** arrow from (x1,y1) to (x2,y2) */
export const arrow = (x1: number, y1: number, x2: number, y2: number, f: Tone = 'hot', w = 4) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = w * 1.9;
  const bx = x2 - Math.cos(a) * h, by = y2 - Math.sin(a) * h, nx = -Math.sin(a) * h * 0.8, ny = Math.cos(a) * h * 0.8;
  const sh = `M${x1} ${y1}L${r(bx)} ${r(by)}`;
  return `<path d="${sh}" ${NOFILL} stroke="var(--ink)" stroke-width="${w + 2.8}" stroke-linecap="round"/><path d="${sh}" ${NOFILL} stroke="var(--${f})" stroke-width="${w}" stroke-linecap="round"/><path d="M${x2} ${y2}L${r(bx + nx)} ${r(by + ny)}L${r(bx - nx)} ${r(by - ny)}Z" fill="var(--${f})" ${OLW(2.2)}/>`;
};
/** speed lines (list of [x1,y1,x2,y2]) */
export const speed = (ls: number[][], f: Tone = 'paper', w = 2) =>
  ls.map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}" stroke="var(--ink)" stroke-width="${w + 2}" stroke-linecap="round"/><path d="M${a} ${b}L${c} ${d}" stroke="var(--${f})" stroke-width="${w}" stroke-linecap="round"/>`).join('');
/** concentric sound / shock arcs opening to the right */
export const waves = (x: number, y: number, n = 3, f: Tone = 'hot') =>
  Array.from({ length: n }, (_, i) => {
    const k = 6 + i * 6, d = `M${x + k * 0.5} ${y - k}Q${x + k * 1.3} ${y} ${x + k * 0.5} ${y + k}`;
    return `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="5.2" stroke-linecap="round"/><path d="${d}" ${NOFILL} stroke="var(--${f})" stroke-width="2.4" stroke-linecap="round"/>`;
  }).join('');
/** ground shadow ellipse */
export const ground = (x = 32, y = 55, rx = 17) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="3.2" fill="var(--ink)" opacity=".38"/>`;
/** ghost copy of a drawing */
export const ghost = (inner: string, dx = -6, a = 0.38) => `<g transform="translate(${dx} 0)" opacity="${a}">${inner}</g>`;
/** category shield wedge sitting behind guarded items */
export const wedge = () => P('M32 5 54 13V32Q54 49 32 59 10 49 10 32V13Z', 'hot', 'fill-opacity=".28" stroke-width="2"');

/* ---------- a person, built from limbs: origin at the middle of the body ---------- */
export type Legs = 'stand' | 'walk' | 'run' | 'crouch' | 'air' | 'wide';
export type Arms = 'down' | 'up' | 'guard' | 'wide' | 'fwd' | 'swing' | 'rear';
export interface Pose { legs?: Legs; arms?: Arms; lean?: number; acc?: string; held?: string; }
const LEGS: Record<Legs, string[]> = {
  stand: ['M-3 7L-4 24', 'M3 7L4 24'], walk: ['M-1 7L-9 24', 'M1 7L8 23'], run: ['M-1 7L-12 19L-7 24', 'M1 7L10 16L15 22'],
  crouch: ['M-3 8L-11 16L-8 24', 'M3 8L11 16L8 24'], air: ['M-2 7L-10 16L-6 20', 'M2 7L9 14L15 17'], wide: ['M-3 7L-12 24', 'M3 7L12 24'],
};
const ARMS: Record<Arms, { d: string[]; hand: [number, number] }> = {
  down: { d: ['M-6-6L-9 4'], hand: [-9, 5] }, up: { d: ['M-6-6L-12-18', 'M6-6L12-18'], hand: [12, -19] },
  guard: { d: ['M-6-6L-8-1L3-12', 'M6-6L9-1L5-13'], hand: [4, -13] }, wide: { d: ['M-6-6L-16-8', 'M6-6L16-8'], hand: [16, -8] },
  fwd: { d: ['M-6-6L-9 4', 'M6-6L16-6'], hand: [17, -6] }, swing: { d: ['M-6-6L-14 0', 'M6-6L15-16'], hand: [16, -17] }, rear: { d: ['M6-6L-6-2L-16-6'], hand: [-17, -6] },
};
/** held: drawn at the hand, in hand coordinates; acc: drawn in head coordinates (head centre = origin, radius 6.5) */
export const man = (o: Pose = {}) => {
  const a = ARMS[o.arms ?? 'down'], legs = LEGS[o.legs ?? 'stand'];
  const body = L(legs[0], 6, 'c2') + L(legs[1], 6, 'c2') +
    P('M-7-9Q0-12 7-9L6 8Q0 10-6 8Z', 'c1') + S('M2-10Q7-9 7-9L6 8Q3 9 2 8Z') + H('M-4-7L-3 4') +
    a.d.map(d => L(d, 4.5, 'c1')).join('') +
    `<g transform="translate(${a.hand[0]} ${a.hand[1]})">${o.held ?? ''}${C(0, 0, 2.8, 'paper', 'stroke-width="2"')}</g>` +
    `<g transform="translate(0 -17)">${C(0, 0, 6.5, 'paper')}${S('M3-5.5Q7 0 3 6Q5.5 0 3-5.5Z')}${o.acc ?? ''}</g>`;
  return `<g transform="rotate(${o.lean ?? 0} 0 8)">${body}</g>`;
};

/* ---------- TOMAS TAGAY props ---------- */
export const chair = () =>
  L('M-10 4L-12 17M10 4L12 17M-5 4L-6 15M5 4L6 15', 2.6, 'c2') + R(-9, -18, 18, 13, 'c1', 3) +
  R(-5.5, -15, 2.2, 7, 'ink', 1, 'stroke-width="0"') + R(-1, -15, 2.2, 7, 'ink', 1, 'stroke-width="0"') + R(3.3, -15, 2.2, 7, 'ink', 1, 'stroke-width="0"') +
  P('M-11-4H11L15 6H-15Z', 'c1') + S('M-15 6L-11-4 0-4-3 6Z', 0.22) + H('M-8-2H9') + H('M-9-16H5', 1.6);
export const bottle = () =>
  P('M-5-1V14Q-5 17-2 17H2Q5 17 5 14V-1Q5-6 2-8V-16H-2V-8Q-5-6-5-1Z', 'c2') + R(-2.6, -19, 5.2, 4, 'hot', 1) + R(-5, 4, 10, 7, 'paper', 1) + T('M-3 7H3', 'c1', 1.8) + H('M-3.2-2V2') + S('M2-8Q5-6 5-1V14Q5 17 2 17Z', 0.3);
export const towel = () =>
  P('M-18-3Q-8-13 2-6T18-9V1Q9 5 1 2T-18 7Z', 'paper') + T('M-12-1-12 6M-6-5-6 3M0-3 0 4M6-3 6 3M12-4 12 1', 'c1', 2.2) + H('M-15-3Q-8-9 0-4', 1.6) + S('M-18 7L-18-3-12-1-12 6Z', 0.18);
export const mic = () =>
  L('M0-3L-2 16', 3.6, 'c2') + C(0, -9, 8, 'c1') + T('M-7-9H7M0-17V-1M-5-14L5-4M5-14L-5-4', 'ink', 1.2) + R(-4, 0, 8, 3, 'hot', 1) + H('M-5-13Q-3-15 0-15', 1.6);
export const notes = () => {
  const d = 'M-6 10V-12L10-15V6';
  return `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" ${NOFILL} stroke="var(--paper)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` + E(-9, 11, 5.5, 4.2, 'c1') + E(7, 7, 5.5, 4.2, 'c1');
};
export const foam = () => C(-8, 4, 8, 'paper') + C(4, -2, 10, 'paper') + C(12, 8, 6.5, 'paper') + C(-2, 10, 6, 'paper') + S('M4 8Q12 2 10 14L-2 16Z', 0.14) + H('M-1-8Q4-10 8-6', 1.5);
/** drunk head: red cheeks */
export const flush = () => `<ellipse cx="-3.5" cy="2" rx="2" ry="1.3" fill="var(--c1)"/><ellipse cx="3.5" cy="2" rx="2" ry="1.3" fill="var(--c1)"/>`;
export const cap = () => P('M-7-1Q-7-9 0-9T7-1L10 1H-8Z', 'c2', 'stroke-width="2"');

/* ---------- PROMPTITA props ---------- */
export const phone = (screen = '') =>
  R(-9, -16, 18, 32, 'ink', 4) + R(-7, -13, 14, 24, 'c1', 1.5, 'stroke-width="0"') + screen + H('M-5-11 3-11-5-3', 1.7) + C(0, 13.5, 1.6, 'paper', 'stroke-width="0"');
export const kitten = () =>
  P('M-3 0Q-18-14-17-4-14 4-4 6Z', 'paper') + P('M3 0Q18-14 17-4 14 4 4 6Z', 'paper') + T('M-6 2-14-6M6 2 14-6', 'c1', 1.2) +
  E(0, 8, 8, 8.5, 'c1') + P('M-8 3L-9-8-3-3ZM8 3 9-8 3-3Z', 'c1') + C(-3, 7, 1.5, 'ink', 'stroke-width="0"') + C(3, 7, 1.5, 'ink', 'stroke-width="0"') + P('M-1.4 10H1.4L0 11.6Z', 'hot', 'stroke-width="1"') + H('M-5 2Q-2 0 1 1', 1.4);
export const pixels = () => {
  const g: [number, number, Tone][] = [[-12, -12, 'c1'], [-4, -12, 'paper'], [4, -12, 'c1'], [-12, -4, 'paper'], [-4, -4, 'c1'], [4, -4, 'hot'], [-12, 4, 'c1'], [-4, 4, 'hot'], [4, 4, 'paper'], [12, -4, 'c1'], [12, 4, 'paper']];
  return g.map(([x, y, f]) => R(x, y, 7, 7, f, 0.6, 'stroke-width="2"')).join('');
};
export const loading = () => {
  const d = 'M0-13A13 13 0 1 1-13 0';
  return `<circle r="13" ${NOFILL} stroke="var(--ink)" stroke-width="8"/><circle r="13" ${NOFILL} stroke="var(--paper)" stroke-width="4" opacity=".55"/><path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/><path d="${d}" ${NOFILL} stroke="var(--c1)" stroke-width="4.4" stroke-linecap="round"/>` + C(0, -13, 3.2, 'hot', 'stroke-width="2"');
};
export const shield = () =>
  P('M0-18 16-12V2Q16 13 0 19-16 13-16 2V-12Z', 'c1') + S('M2-18 16-12V2Q16 13 2 18Z', 0.28) + T('M-9-9H9M-11-2H11M-9 5H9M0-14V16M-8-12-8 12M8-12 8 12', 'ink', 0.9) + H('M-11-9-11 0', 2) + P('M0-6 6-3V3Q6 8 0 10-6 8-6 3V-3Z', 'paper', 'stroke-width="2"');

/* ---------- HOARDENCIA props ---------- */
export const bundt = () =>
  P('M-16 14L-13-4Q0-9 13-4L16 14Z', 'c1') + T('M-8 12-7-4M-3 12-2-6M3 12 3-6M9 12 8-5', 'ink', 1.6) + S('M6-4 13-4 16 14H9Z', 0.3) +
  P('M-14-3Q0-13 14-3 12 3 10 0 8 6 5 1 2 6-1 1-4 5-7 0-10 5-14-3Z', 'paper') + E(0, -6.5, 4, 2, 'ink', 'stroke-width="0"') + C(-9, -7, 2.4, 'hot', 'stroke-width="1.6"') + H('M-9 12-10 0', 1.7);
export const card = () =>
  `<g transform="rotate(-12)">` + R(-17, -11, 34, 22, 'c1', 3.5) + R(-17, -5, 34, 5, 'ink', 0) + R(-13, 3, 8, 5, 'paper', 1, 'stroke-width="1.6"') + star(8, 5.5, 2, 4.6, 5, 'hot') + H('M-14-8H8', 1.7) + `</g>`;
export const cart = () =>
  L('M-19-13H-14L-10 8H13', 3, 'c2') + P('M-13-9H18L14 5H-10Z', 'c1') + T('M-5-9-3 5M3-9 4 5M10-9 10 5M-12-3H16', 'ink', 1.2) + H('M-10-7H15', 1.7) + C(-6, 14, 3.4, 'paper', 'stroke-width="2.2"') + C(10, 14, 3.4, 'paper', 'stroke-width="2.2"');
export const dome = () =>
  P('M-17 6Q-17-16 0-16T17 6Z', 'paper', 'fill-opacity=".55"') + E(0, 8, 19, 4.5, 'c2') + P('M-9 5V-1Q0-5 9-1V5Z', 'c1', 'stroke-width="2"') + C(0, -17, 2.8, 'hot', 'stroke-width="2"') + H('M-12 0Q-12-9-5-12', 1.8);
export const bag = () =>
  P('M-4-14Q-1-20 3-16L2-8Z', 'c2') + P('M5-12 9-18 12-8Z', 'c1') + P('M-12-9H12L14 16H-14Z', 'paper') + R(-13, 0, 26, 6, 'c1', 0, 'stroke-width="2"') + S('M6-9H12L14 16H8Z', 0.2) + H('M-9-6-10 14', 1.8) + T('M-5-9Q0-5 5-9', 'ink', 1.4);
export const boxes = () =>
  `<g transform="rotate(-8 -6 10)">` + R(-17, 2, 18, 16, 'c1', 1.5) + T('M-8 2V18', 'paper', 2.2) + `</g>` + R(2, 4, 16, 14, 'paper', 1.5) + T('M10 4V18', 'c1', 2.2) + `<g transform="rotate(14 4 -6)">` + R(-6, -14, 16, 14, 'c2', 1.5) + T('M2-14V0', 'paper', 2.2) + `</g>`;
export const slice = () => P('M-16 8L12-12V4Z', 'paper') + P('M-16 8 12 4V12L-16 14Z', 'c1') + H('M-10 4 8-6', 1.6) + C(8, -9, 2.6, 'hot', 'stroke-width="1.8"');
export const cakeWhole = () => P('M-17 6V-3H17V6Q0 14-17 6Z', 'c1') + E(0, -3, 17, 7, 'paper') + C(0, -8, 3, 'hot', 'stroke-width="2"') + H('M-12 8Q-6 11 0 11', 1.6);
export const tag = () => P('M-10-10H6L14 0 6 10H-10Z', 'paper') + C(-5, 0, 2, 'ink', 'stroke-width="0"') + T('M0-3H7M0 3H5', 'c1', 2.2);

/* ---------- MAYOR BULSA props ---------- */
export const stamp = () =>
  E(0, -13, 8, 5.5, 'c1') + P('M-3-9H3L4 2H-4Z', 'c2') + R(-14, 2, 28, 7, 'c1', 2) + R(-16, 9, 32, 5, 'ink', 1.5) + H('M-10 5H6', 1.6) + H('M-6-14Q0-17 4-15', 1.5);
export const envelope = () =>
  `<g transform="rotate(-8)">` + R(-14, -17, 28, 12, 'c1', 1.5, 'transform="rotate(-6 0 -11)"') + R(-17, -9, 34, 22, 'paper', 2.5) + P('M-17-9 0 4 17-9', 'paper', 'stroke-width="2.2"') + S('M-17 13-3 1 0 4 17-9V13Z', 0.16) + C(0, 3.5, 3.4, 'hot', 'stroke-width="1.8"') + `</g>`;
export const briefcase = () => {
  const d = 'M-6-9V-14Q-6-17-3-17H3Q6-17 6-14V-9';
  return `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="5.6" stroke-linecap="round"/><path d="${d}" ${NOFILL} stroke="var(--c2)" stroke-width="2.6" stroke-linecap="round"/>` +
    R(-18, -9, 36, 24, 'c1', 3.5) + T('M-18 1H18', 'ink', 2) + R(-3.5, -2, 7, 7, 'paper', 1.2, 'stroke-width="2"') + S('M10-9H18V15H6Z', 0.22) + H('M-14-6H8', 1.8);
};
const ribbon = () => P('M-18-6Q-9-12-2-6T18-8L18 0Q9 4 2 0T-18 6Z', 'hot');
export const tape = () => ribbon() + `<g transform="rotate(35)">` + ribbon() + `</g>` + H('M-14-5Q-8-8-3-4', 1.7) + R(-4, -4, 8, 8, 'paper', 1.5, 'stroke-width="1.8" transform="rotate(45)"');
export const bill = () =>
  R(-16, -9, 32, 18, 'c1', 2) + R(-12, -5.5, 24, 11, 'paper', 1, 'stroke-width="1.4"') + C(0, 0, 4, 'c2', 'stroke-width="1.6"') + H('M-14-7-4-7', 1.4);
export const bills = () => `<g transform="rotate(-18 0 12)">${bill()}</g><g transform="rotate(14 0 12)">${bill()}</g>` + at(bill(), 0, -1);
export const scissors = () =>
  `<g transform="rotate(-28)"><path d="M-2 4 14-16 17-13 4 6Z" fill="var(--paper)" ${OL}/></g><g transform="rotate(28)"><path d="M2 4-14-16-17-13-4 6Z" fill="var(--paper)" ${OL}/></g>` +
  `<g transform="rotate(-28)">${H('M3 0 12-12', 1.6)}<ellipse cx="-3" cy="12" rx="5" ry="7" ${NOFILL} stroke="var(--ink)" stroke-width="7"/><ellipse cx="-3" cy="12" rx="5" ry="7" ${NOFILL} stroke="var(--hot)" stroke-width="3.6"/></g><g transform="rotate(28)"><ellipse cx="3" cy="12" rx="5" ry="7" ${NOFILL} stroke="var(--ink)" stroke-width="7"/><ellipse cx="3" cy="12" rx="5" ry="7" ${NOFILL} stroke="var(--c1)" stroke-width="3.6"/></g>` + C(0, 3, 2.3, 'c2', 'stroke-width="1.8"');
export const ring = () => `<circle r="6.5" ${NOFILL} stroke="var(--ink)" stroke-width="6.5"/><circle r="6.5" ${NOFILL} stroke="var(--c2)" stroke-width="3"/>` + P('M-3-9H3L4-12H-4Z', 'paper', 'stroke-width="1.6"') + H('M-6-3Q-5-6-3-7', 1.3);

/* ---------- MARITES props ---------- */
export const fan = () => {
  let s = '';
  for (let i = 0; i < 5; i++) { const a0 = (-148 + i * 23) * Math.PI / 180, a1 = a0 + 23 * Math.PI / 180; s += `<path d="M0 12L${pol(0, 12, 28, a0)}A28 28 0 0 1 ${pol(0, 12, 28, a1)}Z" fill="var(--${i % 2 ? 'paper' : 'c1'})" ${OLW(2.2)}/>`; }
  return `<g transform="translate(0 -2) scale(.82)">` + s + `</g>` + L('M0 11 0 18', 4, 'c2') + C(0, 9, 2.4, 'hot', 'stroke-width="1.8"');
};
export const bubble = (dots = true) =>
  P('M-16-6Q-16-15 0-15T16-6Q16 4 0 4L-8 5-12 13-10 3Q-16 1-16-6Z', 'paper') + S('M10 0Q16-3 16-6Q16 3 4 4Z', 0.15) +
  (dots ? C(-6, -5, 2, 'c1', 'stroke-width="1.2"') + C(0, -5, 2, 'c1', 'stroke-width="1.2"') + C(6, -5, 2, 'c1', 'stroke-width="1.2"') : T('M-9-8H9M-9-3H4', 'c1', 2.2)) + H('M-12-10Q-8-13-3-13', 1.5);
export const washboard = () =>
  `<g transform="rotate(-10)">` + R(-12, -18, 24, 36, 'c2', 2.5) + R(-8.5, -14, 17, 28, 'paper', 1.5, 'stroke-width="1.8"') + T('M-8-10H8M-8-6H8M-8-2H8M-8 2H8M-8 6H8M-8 10H8', 'c1', 2) + S('M3-14H8.5V14H3Z', 0.16) + H('M-6-12-6 12', 1.4) + `</g>`;
export const soap = () =>
  `<g transform="rotate(-14)">` + R(-14, -7, 28, 15, 'paper', 6) + R(-14, 2, 28, 6, 'c1', 3, 'stroke-width="0" opacity=".5"') + RO(-14, -7, 28, 15, 6) + H('M-9-3H5', 1.7) + `</g>` +
  `<circle cx="9" cy="-14" r="4" fill="var(--paper)" ${OLW(1.6)}/><circle cx="-6" cy="-13" r="2.6" fill="var(--paper)" ${OLW(1.4)}/><circle cx="16" cy="-6" r="2.2" fill="var(--paper)" ${OLW(1.4)}/>`;
export const ear = () =>
  P('M-4-17Q8-18 11-8L12 0 6 3 4 10-1 14-8 16-9 10-4 8-5 2-12-1-12-10-8-16Z', 'paper') + T('M-3-12Q4-12 6-6 6-2 1-1-1 3 1 8', 'ink', 2) + S('M6 3Q4 10-1 14L-8 16Q0 12 1 3Z', 0.2) + H('M-7-12Q-3-15 2-15', 1.5);
export const rolledTowel = () => `<g transform="rotate(-18)">` + R(-17, -6, 34, 12, 'paper', 6) + T('M-9-6V6M-1-6V6M7-6V6', 'c1', 2.4) + E(17, 0, 3.4, 6, 'c1') + H('M-13-3H10', 1.6) + `</g>`;

/* ---------- SUGA-ROLL props ---------- */
export const seven = (f: Tone = 'hot') => {
  const d = 'M-4-6H4L-1 7';
  return `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" ${NOFILL} stroke="var(--${f})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
};
export const reels = () =>
  R(-18, -12, 36, 24, 'c1', 3) + R(-15, -8.5, 9.5, 17, 'paper', 1, 'stroke-width="1.8"') + R(-4.7, -8.5, 9.5, 17, 'paper', 1, 'stroke-width="1.8"') + R(5.5, -8.5, 9.5, 17, 'paper', 1, 'stroke-width="1.8"') +
  at(seven(), -10.2, 0, 0.8) + at(seven(), 0, 0, 0.8) + at(seven(), 10.2, 0, 0.8) + H('M-16-10H12', 1.6) + S('M10-12H18V12H6Z', 0.2);
export const coin = () => C(0, 0, 14, 'c1') + C(0, 0, 9.5, 'c2', 'stroke-width="1.8"') + star(0, 0, 2.6, 6, 5, 'paper') + H('M-10-6Q-7-11-1-12.5', 2) + S('M6 11Q13 6 14 0 14 9 6 13Z', 0.3);
export const coinStack = () => E(0, 12, 14, 5, 'c1') + E(0, 7, 14, 5, 'c1') + E(0, 2, 14, 5, 'c2') + E(0, -3, 14, 5, 'c1') + E(0, -3, 9, 3, 'c2', 'stroke-width="1.6"') + H('M-11 1Q-8-1-4-1', 1.4);
export const clover = () =>
  [[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, y]) => `<g transform="translate(${x} ${y})">${C(0, 0, 6.5, 'c1')}</g>`).join('') + L('M1 4Q4 14 10 18', 3, 'c2') + C(0, 0, 2.4, 'paper', 'stroke-width="1.6"') + H('M-9-9Q-6-12-3-11', 1.4);
export const beltbag = () => {
  const d = 'M-18-6Q0-12 18-6';
  return `<path d="${d}" ${NOFILL} stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/><path d="${d}" ${NOFILL} stroke="var(--c2)" stroke-width="3.6" stroke-linecap="round"/>` +
    P('M-12-5H12Q16-5 16 0V8Q16 13 12 13H-12Q-16 13-16 8V0Q-16-5-12-5Z', 'c1') + T('M-15 3Q0 6 15 3', 'ink', 2) + R(-2, 0, 4, 6, 'paper', 1, 'stroke-width="1.6"') + S('M8-5H12Q16-5 16 0V8Q16 13 12 13H6Z', 0.22) + H('M-12-2H5', 1.7);
};
export const slipper = () =>
  P('M-8-16Q0-20 8-16 11-6 9 6 7 17 0 19-7 17-9 6-11-6-8-16Z', 'c1') + P('M-8-1Q0-9 8-1L0-5Z', 'c2', 'stroke-width="2"') + H('M-6-14Q-7-6-6 4', 1.8) + C(0, 1, 1.6, 'ink', 'stroke-width="0"');
export const lever = () => R(-6, 8, 12, 9, 'c2', 1.5) + L('M0 9V-10', 3.6, 'paper') + C(0, -13, 6.5, 'hot') + H('M-3.5-16Q-1-18 1-17', 1.6);
export const reelOne = () => R(-8, -16, 16, 32, 'paper', 4) + at(seven(), 0, 0, 1.1) + T('M-8-8H8M-8 8H8', 'c1', 1.6) + H('M-5-13-5 13', 1.6);

/* ---------- BOY BAKAL props ---------- */
export const pipe = () =>
  R(-19, -4.5, 38, 9, 'paper', 4) + R(-19, 0, 38, 4.5, 'c2', 2, 'stroke-width="0" opacity=".45"') + RO(-19, -4.5, 38, 9, 4) + T('M-6-4.5V4.5M13-4.5V4.5', 'ink', 1.6) + H('M-15-1.7H0', 1.6) + R(12, -4.5, 7, 9, 'hot', 3, 'fill-opacity=".85"');
export const hardhat = () =>
  P('M-15 6Q-15-14 0-14T15 6Z', 'c1') + R(-18, 5, 36, 5, 'c2', 2.2) + R(-3, -15, 6, 20, 'c2', 1.5, 'stroke-width="2"') + S('M7-12Q15-6 15 6H8Z', 0.25) + H('M-11 0Q-10-8-5-11', 2);
export const sparks = () => [[0, 0, 0], [10, -9, 40], [-9, -10, -40], [12, 6, 80], [-11, 5, -80]].map(([x, y, a], i) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0-3 2 0 0 11-2 0Z" fill="var(--${i % 2 ? 'paper' : 'hot'})" stroke="var(--ink)" stroke-width="1.4" stroke-linejoin="round"/></g>`).join('');
export const can = () =>
  P('M-8-12Q0-15 8-12V14Q0 17-8 14Z', 'c1') + R(-8, -2, 16, 10, 'c2', 0, 'stroke-width="1.6"') + P('M2-1-3 5H0L-1 9 4 3H1Z', 'paper', 'stroke-width="1.4"') + E(0, -12.5, 8, 2.4, 'paper', 'stroke-width="2"') + S('M4-13Q8-12 8-12V14Q6 15 4 15Z', 0.28) + H('M-5-8-5 12', 1.6);
export const crack = () => {
  const d = 'M-12 2L-6 4 0 0 4 8 8 3 14 5';
  return P('M-17 2L-9-1-6 5 0-2 4 7 9 0 17 3 17 8 9 6 4 13 0 5-6 11-10 4-17 7Z', 'ink') + `<path d="${d}" ${NOFILL} stroke="var(--hot)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` +
    P('M-14-6-10-12-6-6Z', 'c2', 'stroke-width="2"') + P('M8-5 12-13 15-5Z', 'c2', 'stroke-width="2"');
};
export const rebar = () => [-8, 0, 8].map((y, i) => `<g transform="rotate(${-14 + i * 4})">` + R(-19, y - 2.6, 38, 5.2, 'c2', 2.2, 'stroke-width="2.2"') + T(`M-11 ${y - 2.6}V${y + 2.6}M-3 ${y - 2.6}V${y + 2.6}M5 ${y - 2.6}V${y + 2.6}M13 ${y - 2.6}V${y + 2.6}`, 'ink', 1.2) + `</g>`).join('');
export const smoke = () => C(-4, 8, 8, 'paper') + C(6, 4, 9, 'paper') + C(0, -6, 8, 'paper') + C(-9, -2, 6, 'paper') + C(10, -8, 6, 'paper') + S('M6 12Q15 8 14 0 16 12 4 14Z', 0.15) + H('M-3-10Q1-13 5-10', 1.5);

/* ---------- LOLA VOLTA props ---------- */
export const wheelPart = (rr = 7.5) => `<circle r="${rr}" fill="var(--paper)" ${OL}/><circle r="${rr - 3.2}" fill="var(--c1)" stroke="var(--ink)" stroke-width="1.8"/><circle r="1.6" fill="var(--ink)"/>`;
export const ebike = () =>
  at(wheelPart(), -12, 9) + at(wheelPart(), 14, 9) + L('M-12 9L-3-3H8L14 9M-3-3-1 9H-12M8-3 6-10', 2.6, 'c1') + P('M-2-6Q4-9 10-6V-3H-2Z', 'c2', 'stroke-width="2.2"') + L('M5-10 12-12', 2.4, 'paper') + R(-4, 3, 8, 6, 'hot', 1.4, 'stroke-width="2"') + P('M-17-5H-8V-2H-17Z', 'c1', 'stroke-width="2"') + C(16, -9, 2.4, 'paper', 'stroke-width="1.8"');
export const battery = () => R(-14, -8, 26, 16, 'c1', 2.5) + R(12, -4, 4, 8, 'ink', 1) + P('M1-6-5 1H-1L-2 6 4-1H0Z', 'paper', 'stroke-width="1.4"') + S('M6-8H12V8H4Z', 0.25) + H('M-12-5H-1', 1.6);
export const wheelBolt = () =>
  `<circle r="14" fill="var(--paper)" ${OL}/><circle r="9.5" fill="var(--c1)" stroke="var(--ink)" stroke-width="2"/><path d="M0-9.5V9.5M-9.5 0H9.5M-6.7-6.7 6.7 6.7M6.7-6.7-6.7 6.7" stroke="var(--ink)" stroke-width="1.2"/>` + at(P('M2-8-5 1H-1L-2 8 5-2H1Z', 'hot', 'stroke-width="1.6"'), 0, 0, 0.9) + H('M-10-6Q-7-11-2-12', 1.8);
export const horn = () => P('M-16-4-8-4 8-14V14L-8 4H-16Z', 'c1') + R(-18, -5, 6, 10, 'c2', 2, 'stroke-width="2"') + S('M2-11 8-14V14L2 10Z', 0.25) + H('M-6-2 5-9', 1.7);
export const headlight = () =>
  `<path d="M-2-9 18-17V17L-2 9Z" fill="var(--paper)" opacity=".55"/><path d="M-2-9 18-17M-2 9 18 17" stroke="var(--hot)" stroke-width="2" stroke-linecap="round"/>` + P('M-14-9Q-4-10-4 0T-14 9Q-18 0-14-9Z', 'c2') + C(-11, 0, 3.6, 'paper', 'stroke-width="1.8"');
export const veg = () =>
  P('M-4-10 4-8 0 17Z', 'hot') + T('M-2-5H2M-1 2 1 2', 'ink', 1.4) + P('M-4-10Q-8-17-3-16 0-18 2-14 6-17 4-8Z', 'c2', 'stroke-width="2"') +
  `<g transform="translate(10 4) rotate(30)">` + E(0, 4, 6, 9, 'c1') + P('M-3-6Q0-11 3-6Z', 'c2', 'stroke-width="1.8"') + H('M-3 0-3 8', 1.5) + `</g>` + `<g transform="translate(-11 6)">` + C(0, 0, 7, 'paper') + P('M-5-1Q0-6 5-1', 'c2', 'stroke-width="1.8"') + `</g>`;
