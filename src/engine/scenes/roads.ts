import * as THREE from 'three';
import { rng } from '../paint';

/** Vehicle lanes, drivers and traffic lights on the crossing. No drawing, so it can be tested on its own. */
export type Kind = 'jeep' | 'trike' | 'bus' | 'car' | 'moto';
export const LENGTH: Record<Kind, number> = { jeep: 6.8, trike: 2.6, bus: 10.8, car: 4.4, moto: 2.4 };
export const HALF: Record<Kind, number> = { jeep: 1.08, trike: 1.4, bus: 1.3, car: .92, moto: .42 };
const STEP = .5;

/** A path vehicles follow, measured by distance along it. Phase 0 is the main road's green, 1 the side streets'. */
export class Lane {
  readonly len: number; private x: Float32Array; private z: Float32Array;
  constructor(pts: [number, number][], readonly stop: number, readonly phase: 0 | 1) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'); c.arcLengthDivisions = 600; this.len = c.getLength();
    const n = Math.ceil(this.len / STEP) + 1, p = new THREE.Vector3(); this.x = new Float32Array(n); this.z = new Float32Array(n); for (let i = 0; i < n; i++) { c.getPointAt(Math.min(1, i * STEP / this.len), p); this.x[i] = p.x; this.z[i] = p.z; }
  }
  /** position and direction at distance s */
  pose(s: number, o: { x: number; z: number; dx: number; dz: number }) {
    const f = THREE.MathUtils.clamp(s / STEP, 0, this.x.length - 2.01), i = Math.floor(f), k = f - i, { x, z } = this; o.x = x[i] + (x[i + 1] - x[i]) * k; o.z = z[i] + (z[i + 1] - z[i]) * k;
    const a = Math.max(0, i - 1), b = Math.min(x.length - 2, i + 2), d = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1; o.dx = (x[b] - x[a]) / d; o.dz = (z[b] - z[a]) / d; return o;
  }
  /** true where the lane passes between the crosswalks */
  inside(s: number) { const p = this.pose(s, { x: 0, z: 0, dx: 0, dz: 0 }); return Math.abs(p.x) < 31 && p.z > -17; }
}
const H = .8660254;
/** a point on a side street: sx picks the street, t runs along it, o is the offset from its centre line */
const road = (sx: number, t: number, o: number): [number, number] => [sx * 12.75 + sx * .5 * t + o * H, -9.25 - H * t + sx * o * .5];
const K = (s: string) => s.split(' ') as Kind[];
/** During a green, no two of its paths cross; paths may only join or leave each other. */
export const plan = () => [
  { lane: new Lane([[95, -2.6], [30, -2.6], [-30, -2.6], [-95, -2.6]], 64, 0), kinds: K('car jeep moto trike car jeep bus trike car') },
  { lane: new Lane([[95, 1.4], [30, 1.4], [-30, 1.4], [-95, 1.4]], 64, 0), kinds: K('bus car jeep moto car jeep trike') },
  { lane: new Lane([[-95, 7.4], [-30, 7.4], [30, 7.4], [95, 7.4]], 64, 0), kinds: K('jeep car trike moto bus') },
  { lane: new Lane([[-95, 11.8], [-30, 11.8], [30, 11.8], [95, 11.8]], 64, 0), kinds: K('trike jeep car moto jeep trike car jeep moto') },
  { lane: new Lane([road(-1, 70, -2.6), road(-1, 30, -2.6), road(-1, 5, -2.6), [-17.5, -4.4], [-23, -2.7], [-32, -2.6], [-95, -2.6]], 62, 1), kinds: K('jeep trike car jeep moto car') },
  { lane: new Lane([road(1, 70, -2.6), road(1, 30, -2.6), road(1, 4, -2.6), [5, -2.4], [-3, .9], [-13, 1.4], [-40, 1.4], [-95, 1.4]], 62, 1), kinds: K('car jeep moto bus trike jeep') },
  { lane: new Lane([[-95, 7.4], [-34, 7.4], [-2, 7.4], [8, 5.6], [14, .4], road(1, 2, 2.6), road(1, 24, 2.6), road(1, 70, 2.6)], 64, 1), kinds: K('trike car jeep moto') },
];
export interface Car { id: number; kind: Kind; i: number; lane: Lane; s: number; v: number; max: number; off: boolean; x: number; z: number; dx: number; dz: number; by: number; held: number }

/** Everyone keeps their distance from whatever is on the road ahead, whichever lane it belongs to. */
export class Flow {
  readonly cars: Car[] = []; private lanes: { lane: Lane; row: Car[] }[] = []; private p = { x: 0, z: 0, dx: 0, dz: 0 };
  constructor(lanes = plan(), seed = 5) {
    const R = rng(seed), n: Partial<Record<Kind, number>> = {};
    for (const { lane, kinds } of lanes) {
      const row: Car[] = [], gap = lane.len / kinds.length; let s = lane.len - 6;
      kinds.forEach((kind, j) => {
        const c: Car = { id: this.cars.length, kind, i: n[kind] ?? 0, lane, s: Math.min(s, lane.len - gap * (j + .3 + R() * .4)), v: 6, max: 7 + R() * 3, off: false, x: 0, z: 0, dx: 0, dz: 0, by: -1, held: 0 }; n[kind] = c.i + 1;
        for (; ; c.s -= 1) { lane.pose(c.s, c); if (c.s < 6) { c.off = true; break; } const e = LENGTH[kind] / 2; if (lane.phase === 1 && (lane.inside(c.s - e) || lane.inside(c.s + e))) continue; if (!this.cars.some(o => !o.off && overlap(c, o, 1.6))) break; }   /* never start on top of someone, or in the junction on a red */
        s = c.s - 9; row.push(c); this.cars.push(c);
      });
      this.lanes.push({ lane, row });
    }
  }
  /** free road in front of c, looking along its own path */
  private ahead(c: Car) {
    const L = LENGTH[c.kind] / 2, W = HALF[c.kind] + .45, { p } = this; let room = 1e3; c.by = -1;
    for (const o of this.cars) {
      if (o === c || o.off || (o.x - c.x) ** 2 + (o.z - c.z) ** 2 > (L + 21 + LENGTH[o.kind] / 2) ** 2 || ((o.x - c.x) * c.dx + (o.z - c.z) * c.dz < -L && c.dx * o.dx + c.dz * o.dz > .9)) continue; const l = LENGTH[o.kind] / 2, w = HALF[o.kind];
      for (let d = 0; d < Math.min(20, room + 1.2); d += 1) {
        c.lane.pose(c.s + L + d, p); const ex = p.x - o.x, ez = p.z - o.z, u = ex * o.dx + ez * o.dz, v = ex * o.dz - ez * o.dx, turn = Math.abs(p.dx * o.dx + p.dz * o.dz), rl = W * Math.sqrt(1 - turn * turn), rw = W * turn;
        if (Math.abs(u) < l + rl && Math.abs(v) < w + rw) { if (d - 1.2 < room) { room = Math.max(0, d - 1.2); c.by = o.id; } break; }
      }
    }
    return room;
  }
  /** go: which light phase is green, negative for none */
  update(dt: number, go: number) {
    if (dt > .05) { this.update(dt / 2, go); dt /= 2; }
    for (const { lane, row } of this.lanes) {
      row.sort((a, b) => b.s - a.s);
      row.forEach((c, j) => {
        const L = LENGTH[c.kind] / 2;
        if (c.off) { lane.pose(L, c); if (this.cars.every(o => o === c || o.off || Math.hypot(o.x - c.x, o.z - c.z) > LENGTH[o.kind] / 2 + L + 5)) { c.off = false; c.s = L; c.v = 6; } return; }
        let room = this.ahead(c); const f = row[j - 1]; if (f && !f.off && f.s > c.s) room = Math.min(room, f.s - LENGTH[f.kind] / 2 - c.s - L - 1.3);
        // two drivers each waiting for the other: the lower number goes first
        c.held = room < .3 && c.by >= 0 && this.cars[c.by].by === c.id && this.cars[c.by].v < .1 ? c.held + dt : 0; if (c.held > 1.2 && c.id < c.by) room = 2;
        if (go !== lane.phase && c.s + L < lane.stop) room = Math.min(room, lane.stop - c.s - L);
        const want = Math.min(c.max, Math.max(0, room) * 1.1); c.v = Math.max(0, c.v + THREE.MathUtils.clamp(want - c.v, -14 * dt, 4 * dt)); c.s += Math.min(c.v * dt, Math.max(0, room));
        if (c.s > lane.len - 2) { c.off = true; c.s = 0; c.v = 0; }
        lane.pose(c.s, c);
      });
    }
  }
  /** is anything still inside the junction? */
  busy() { return this.cars.some(c => !c.off && c.s + LENGTH[c.kind] / 2 > c.lane.stop + .5 && c.s < c.lane.stop + 80 && c.lane.inside(c.s - LENGTH[c.kind] / 2)); }
}
/** do two vehicles touch? separating-axis test on their footprints, grown by `m` */
export function overlap(a: Car, b: Car, m = 0) {
  const ex = b.x - a.x, ez = b.z - a.z, la = LENGTH[a.kind] / 2 + m, lb = LENGTH[b.kind] / 2, wa = HALF[a.kind] + m, wb = HALF[b.kind], c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
  return Math.abs(ex * a.dx + ez * a.dz) < la + lb * c + wb * s && Math.abs(ex * a.dz - ez * a.dx) < wa + lb * s + wb * c && Math.abs(ex * b.dx + ez * b.dz) < lb + la * c + wa * s && Math.abs(ex * b.dz - ez * b.dx) < wb + la * s + wa * c;
}
/** Main road, side streets, then everyone walks. Nobody gets a green until the last vehicle or person is out of the way. */
export class Lights {
  phase = 0; t = 3; private T = [10, 7, 10];
  step(dt: number, cars: () => boolean, walkers: number) {
    this.t += dt; const { phase, t, T } = this; if (t > T[phase] && !(phase === 2 ? walkers > 0 : cars())) { this.phase = (phase + 1) % 3; this.t = 0; }
    return this.phase === 2 ? -1 : this.t < T[this.phase] ? this.phase : -2;
  }
  get mayStart() { return this.phase === 2 && this.t < 7; }
}
