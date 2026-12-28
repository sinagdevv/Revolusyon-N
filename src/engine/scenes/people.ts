import { rng } from '../paint';

/** Who walks where on the crossing. Pure logic, no drawing, so it can be tested on its own. Metres; +z is towards the camera. */
type P = [number, number];
const H = .8660254;
/** a point beside a slanted road: t along it, o away from the kerb. 'W' = the wedge building's side, 'S' = the outer block's side */
const flank = (b: 'W' | 'S', s: number, t: number, o: number): P => b === 'W' ? [s * (8 + .5 * t - H * o), -12 - H * t - .5 * o] : [s * (17.5 + .5 * t + H * o), -6.5 - H * t + .5 * o];
export function onRoad(x: number, z: number) { const a = Math.abs(x); return !(z > 15 || (z < -12 && a < 8 + (-12 - z) * .57735) || (z < -6.5 && a > 17.5 + (-6.5 - z) * .57735)); }

/** street-food carts, trees and poles that people walk around: x, z, radius */
const BLOCKS: [number, number, number][] = [];
for (const s of [-1, 1]) {
  for (let i = 0; i < 4; i++) BLOCKS.push([s * (23 + i * 9.5), -7.9, 1], [s * (27.5 + i * 11), -7.5, .4], [s * (20 + i * 13), -7.2, .3]);
  for (let i = 0; i < 3; i++) { const t = 14 + i * 17; BLOCKS.push([s * (8 + .5 * t - 1.2), -12 - H * t, .95], [s * (17.5 + .5 * (9 + i * 17) + 1), -6.5 - H * (9 + i * 17), .4]); }
}
const clear = (x: number, z: number) => BLOCKS.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + .3);

type Place = 'W' | 'N' | 'L' | 'R' | 'l' | 'r';   // wedge, near side, left and right blocks, near-left, near-right
interface Slot { x: number; z: number; row: number; taken: boolean }
interface Link { from: Place; to: Place; w: number; slots: Slot[]; land: (s: Slot) => P }
export interface Person {
  x: number; z: number; vx: number; vz: number; ry: number; look: number; phase: number; amt: number; phone: number;
  state: 'off' | 'in' | 'wait' | 'cross' | 'out'; path: P[]; at: number; link: Link | null; slot: Slot | null; pace: number; delay: number; stuck: number; texts: boolean; turn: number; mate: number; y: number;
}

export class People {
  readonly all: Person[]; alive = 0; onRoad = 0; time = 0; private R: () => number; private links: Link[]; private due = 0; private head = new Int32Array(1024); private next: Int32Array; private open = false; private openT = 0;
  constructor(readonly n: number, seed = 77, warm = 9) {
    this.R = rng(seed); this.next = new Int32Array(n); this.links = this.makeLinks();
    this.all = Array.from({ length: n }, () => ({ x: 0, z: 0, vx: 0, vz: 0, ry: 0, look: 0, phase: 0, amt: 0, phone: 0, state: 'off' as const, path: [], at: 0, link: null, slot: null, pace: 1.6, delay: 0, stuck: 0, texts: false, turn: 0, mate: -1, y: .18 }));
    for (let t = 0; t < warm; t += .05) this.update(.05, false);   // the first few are already on their way
  }
  private rr(a: number, b: number) { return a + this.R() * (b - a); }
  private makeLinks(): Link[] {
    const grid = (cols: number, rows: number, at: (c: number, r: number) => P) => { const o: Slot[] = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const [x, z] = at(c + (r % 2) * .5, r), q = { x: x + this.rr(-.13, .13), z: z + this.rr(-.1, .1), row: r, taken: false }; if (clear(q.x, q.z)) o.push(q); } return o; };
    const L: Link[] = [
      { from: 'W', to: 'N', w: .2, slots: grid(17, 3, (c, r) => [-6.8 + c * .8, -12.45 - r * .72]), land: s => [s.x * 1.7 + this.rr(-1.5, 1.5), 15.6] },
      { from: 'N', to: 'W', w: .26, slots: grid(32, 5, (c, r) => [-12.8 + c * .8, 15.45 + r * .75]), land: s => [s.x * .5 + this.rr(-.8, .8), -12.6] },
    ];
    for (const s of [-1, 1]) {
      const S: Place = s < 0 ? 'L' : 'R', n: Place = s < 0 ? 'l' : 'r';
      L.push({ from: S, to: n, w: .08, slots: grid(9, 2, (c, r) => [s * (21.3 + c * .8), -6.85 - r * .62]), land: q => [q.x + this.rr(-.4, .4), 15.6] },
        { from: n, to: S, w: .1, slots: grid(9, 4, (c, r) => [s * (21.2 + c * .8), 15.45 + r * .75]), land: q => [q.x + this.rr(-.4, .4), -6.9] },
        { from: 'W', to: S, w: .045, slots: grid(5, 3, (c, r) => flank('W', s, .3 + c * .8, .4 + r * .7)), land: () => flank('S', s, this.rr(.4, 3.4), .5) },
        { from: S, to: 'W', w: .045, slots: grid(5, 3, (c, r) => flank('S', s, .7 + c * .8 + r * .42, .45 + r * .7)), land: () => flank('W', s, this.rr(.4, 3.4), .5) });
    }
    return L;
  }
  /** a way in from out of sight: a shop door, a side street, or behind the camera. Reversed, it is a way out */
  private way(p: Place): P[] {
    const s = p === 'L' || p === 'l' ? -1 : p === 'R' || p === 'r' ? 1 : this.R() < .5 ? -1 : 1, r = this.R();
    if (p === 'N') return r < .72 ? [[this.rr(-19, 19), 31]] : [[s * 50, this.rr(16.5, 19)]];
    if (p === 'l' || p === 'r') return r < .55 ? [[s * this.rr(17, 34), 31]] : [[s * 50, this.rr(16.2, 19)]];
    const t = this.rr(8, 40), o = this.rr(.3, .6);
    if (p === 'W') return [flank('W', s, t, 3), flank('W', s, t, o), flank('W', s, 3.5, .7)];
    if (r < .4) return [flank('S', s, t, 3), flank('S', s, t, o), flank('S', s, 2.6, 1.2)];
    if (r < .75) { const x = s * this.rr(25, 41); return [[x, -9.7], [x, -8.95]]; }
    return [[s * 50, -8.95]];
  }
  private spawn(link?: Link, near?: Person) {
    const i = this.all.findIndex(q => q.state === 'off'); if (i < 0) return; const p = this.all[i];
    if (!link) { let k = this.R() * this.links.reduce((a, l) => a + l.w, 0); link = this.links.find(l => (k -= l.w) <= 0) ?? this.links[0]; }
    let path: P[], slot: Slot | null = null; const stroll = !near && this.R() < .16;
    if (stroll) { path = [...this.way(link.from), ...this.way(link.from).reverse()]; }
    else {
      // take a spot near the front, so the queue grows from the kerb backwards
      const free = link.slots.filter(q => !q.taken); if (!free.length) return;
      slot = near?.slot ? free.reduce((a, b) => Math.hypot(a.x - near.slot!.x, a.z - near.slot!.z) < Math.hypot(b.x - near.slot!.x, b.z - near.slot!.z) ? a : b) : free[Math.floor(this.R() * Math.min(free.length, 10))];
      slot.taken = true; path = near ? near.path.slice(0, -1).map(([x, z]) => [x + .35, z + .35] as P) : this.way(link.from); path.push([slot.x, slot.z]);
    }
    const [x, z] = path[0], [a, b] = path[1] ?? path[0];
    Object.assign(p, { x, z, vx: 0, vz: 0, ry: Math.atan2(a - x, b - z), path, at: 1, slot, link: stroll ? null : link, state: stroll ? 'out' : 'in', pace: near ? near.pace : this.rr(1.25, 1.95), delay: 0, stuck: 0, texts: this.R() < .28, phone: 0, amt: 0, turn: 0, look: 0, y: onRoad(x, z) ? 0 : .18, mate: near ? this.all.indexOf(near) : -1 });
    this.alive++; if (near) near.mate = i; else if (!stroll && this.R() < .22) this.spawn(link, p);
  }
  private leave(p: Person) { p.state = 'off'; p.mate = -1; this.alive--; }
  private go(p: Person) {
    const l = p.link!, land = l.land(p.slot!); p.slot!.taken = false; p.path = [land, ...this.way(l.to).reverse()]; p.at = 0; p.state = 'cross'; p.stuck = 0;
  }
  /** walk: may people still step off the kerb? */
  update(dt: number, walk: boolean) {
    if (dt > .05) { this.update(dt / 2, walk); dt /= 2; }
    this.time += dt; this.openT = walk ? (this.open ? this.openT + dt : 0) : 0; const opened = walk && !this.open; this.open = walk;
    // people trickle in; the street gets busier over its first minute
    this.due += dt * this.n / 62 * Math.min(1, .3 + this.time / 80); while (this.due > 1) { this.due -= this.rr(.5, 1.5); this.spawn(); }
    const key = (x: number, z: number) => ((Math.floor(x) * 73 ^ Math.floor(z) * 179) & 1023), { head, next, all } = this; head.fill(-1); all.forEach((p, i) => { if (p.state === 'off') return; const k = key(p.x, p.z); next[i] = head[k]; head[k] = i; });
    this.onRoad = 0;
    for (let i = 0; i < all.length; i++) {
      const p = all[i]; if (p.state === 'off') continue;
      if (p.state === 'wait') {
        if (opened) p.delay = p.slot!.row * .55 + this.rr(.1, 1.3);            // front row first, everyone with their own reaction time
        if (walk && this.openT >= p.delay) this.go(p);
        else { p.vx *= 1 - Math.min(1, dt * 6); p.vz *= 1 - Math.min(1, dt * 6); p.x += p.vx * dt; p.z += p.vz * dt; const [a, b] = this.facing(p); this.turnTo(p, Math.atan2(a, b), dt * 2.5); if ((p.turn -= dt) < 0) { p.turn = this.rr(1.5, 5); p.look = this.R() < .5 ? 0 : this.rr(-.9, .9); } p.phone += ((p.texts ? 1 : 0) - p.phone) * Math.min(1, dt * 2); p.amt *= 1 - Math.min(1, dt * 7); continue; }
      }
      const [tx, tz] = p.path[p.at], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1e-6, last = p.at === p.path.length - 1, late = p.state === 'cross' && !walk;
      if (d < (p.state === 'in' && last ? .14 : .55)) {
        if (!last) { p.at++; if (p.state === 'cross') p.state = 'out'; continue; }
        if (p.state === 'in') { p.state = 'wait'; p.delay = walk ? this.openT + this.rr(0, .3) : 0; continue; }
        this.leave(p); continue;
      }
      const ux = dx / d, uz = dz / d; let want = p.pace * (late ? 1.3 : 1), ax = 0, az = 0; if (p.state === 'in' && last) want = Math.min(want, .25 + d * 1.6);
      const ghost = p.stuck > 2.5 || (p.state === 'in' && last && d < .7);
      if (!ghost) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let j = head[key(p.x + a, p.z + b)]; j >= 0; j = next[j]) {
        if (j === i) continue; const q = all[j], ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez); if (e > 1.35 || e < 1e-5) continue;
        if (e < .62) { const k = (.62 - e) * (j === p.mate ? 2 : 5); ax += ex / e * k; az += ez / e * k; }
        const front = -(ex * ux + ez * uz) / e; if (front > .55 && j !== p.mate) { const meet = -(q.vx * ux + q.vz * uz), k = (1.35 - e) * (meet > -.2 ? 1.25 : .5); ax -= uz * k; az += ux * k; if (meet < -.2) want = Math.min(want, Math.max(.5, -meet + (e - .7))); }   // step right for oncoming, slow behind others
      }
      for (const [a, b, r] of BLOCKS) { const ex = p.x - a, ez = p.z - b, e = Math.hypot(ex, ez) || 1e-5; if (e < r + .45) { const k = (r + .45 - e) * 5, side = ex * -uz + ez * ux > 0 ? 1 : -1; ax += ex / e * k - uz * side * k * .6; az += ez / e * k + ux * side * k * .6; } }
      const f = Math.min(1, dt * 4.5); p.vx += (ux * want + ax - p.vx) * f; p.vz += (uz * want + az - p.vz) * f; const v = Math.hypot(p.vx, p.vz), top = Math.max(want, p.pace) * 1.25; if (v > top) { p.vx *= top / v; p.vz *= top / v; }
      p.x += p.vx * dt; p.z += p.vz * dt; const sp = Math.min(v, top); p.stuck = p.vx * ux + p.vz * uz < .35 ? p.stuck + dt : Math.max(0, p.stuck - dt * 2);
      if (sp > .15) this.turnTo(p, Math.atan2(p.vx, p.vz), dt * 6); p.look *= 1 - Math.min(1, dt * 3); p.phone *= 1 - Math.min(1, dt * 3);
      p.amt += (Math.min(1.15, sp / 1.5) - p.amt) * Math.min(1, dt * 6); p.phase += sp * dt * (sp > .1 ? 4.1 / (.72 + .28 * Math.min(1.4, sp / 1.5)) : 0);
      const road = onRoad(p.x, p.z); if (road && p.state === 'cross') this.onRoad++; p.y += ((road ? 0 : .18) - p.y) * Math.min(1, dt * 9);
    }
  }
  private facing(p: Person): P { const l = p.link!; if (l.from === 'W' && l.to === 'N') return [p.slot!.x * .04, 1]; if (l.to === 'W' && l.from === 'N') return [-p.slot!.x * .03, -1]; if (l.to === 'l' || l.to === 'r') return [0, 1]; if (l.from === 'l' || l.from === 'r') return [0, -1]; const s = Math.sign(p.x); return l.from === 'W' ? [s * H, .5] : [-s * H, -.5]; }
  private turnTo(p: Person, a: number, k: number) { const d = Math.atan2(Math.sin(a - p.ry), Math.cos(a - p.ry)); p.ry += d * Math.min(1, k); }
}
