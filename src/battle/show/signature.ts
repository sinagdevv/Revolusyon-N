import * as THREE from 'three';
import type { Fx } from './fx';
import { HOT } from './looks';
import { impactFx } from './vfx/registry';

const C = (h: string, k = 2) => new THREE.Color(h).multiplyScalar(k);
const K = { crim: C('#d8283c'), amber: C('#ffb52e'), turq: C('#2ee0d0'), foam: C('#f4fbff'), bill: C('#6fd36a'), spark: C('#ff8a2a'), viol: C('#a98aff') };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const v = new THREE.Vector3(), q = new THREE.Vector3();

/** per-fighter secondary hit effect on top of the generic one: silhouette and motion, not only colour. pw > .6 gets a bigger version. */
export function signatureHit(fx: Fx, who: string, p: THREE.Vector3, dir: number, pw: number, scale = 1, moveId?: string) {
  if (fx.still) return;
  if (moveId && ['marites', 'hoardencia', 'suga-roll', 'promptita'].includes(who)) return impactFx(fx, who, moveId, p, dir, pw);
  const big = pw > .6, n = (k: number) => Math.max(1, Math.round(k * scale * (big ? 1.5 : 1) * fx.much)), z = big ? 1.3 : 1;
  const sh = (c: THREE.Color, x: number, y: number, o: { size: number; life: number; g: number; drag: number; sp?: number }) => fx.shard(p, v.set(x, y, rnd(-.3, .3)), { col: c, ...o });
  const sl = (ang: number, c: THREE.Color, o: { size?: number; sweep?: number; thick?: number; sq?: number; life?: number; a0?: number } = {}) => fx.put(fx.slashes, p, { size: (o.size ?? 1.2) * z * scale, a0: o.a0 ?? -1.4, sweep: o.sweep ?? 2.6, thick: o.thick ?? .25, sq: o.sq ?? .1, life: o.life ?? .2, ang, col: c, col2: HOT.white });
  const cs = Math.cos(dir), sn = Math.sin(dir);
  const k = ['marites', 'hoardencia', 'suga', 'promptita', 'boy', 'lola', 'mayor', 'tomas'].find(s => who.includes(s));
  switch (k) {
    case 'marites': // fan of thin violet slashes + slow petals
      for (let i = 0; i < n(5); i++) sl(dir + (i - 2) * .32, i % 2 ? K.viol : HOT.pink, { size: 1.5, thick: .12, sweep: 1.4, life: .24 });
      for (let i = 0; i < n(4); i++) sh(HOT.pink, rnd(-1.5, 1.5) + cs * 2, rnd(.3, 2), { size: .09, life: 1, g: .8, drag: 1.5, sp: 3 });
      break;
    case 'hoardencia': // fluttering paper + tag wedge
      for (let i = 0; i < n(6); i++) sh(i % 2 ? K.crim : HOT.gold, rnd(-3, 3) + cs * 2, rnd(.5, 3), { size: .17, life: .9, g: 1.2, drag: 4, sp: 8 });
      fx.put(fx.wedges, p, { size: 1 * z * scale, ang: dir, col: HOT.gold, col2: K.crim, life: .26 });
      break;
    case 'suga': // coins up with gravity + gold ring pop
      for (let i = 0; i < n(6); i++) sh(HOT.gold, rnd(-2, 2), rnd(4, 8), { size: .12, life: .8, g: 12, drag: .5, sp: 14 });
      fx.put(fx.rings, p, { size: 1.3 * z * scale, col: HOT.gold, life: .3, thick: .3 });
      break;
    case 'promptita': // grid-snap squares + glitch lines
      for (let i = 0; i < n(8); i++) { const a = Math.round(rnd(0, 8)) * Math.PI / 4; sh(i % 2 ? HOT.cyan : HOT.white, Math.cos(a) * 6, Math.sin(a) * 6, { size: .07, life: .2, g: 0, drag: 6, st: 0 } as never); }
      for (let i = 0; i < n(2); i++) { q.copy(p); q.y += (i ? .25 : -.25); fx.put(fx.slashes, q, { size: 1.6 * z * scale, ang: 0, a0: -.1, sweep: .2, sq: .02, thick: .15, life: .14, col: HOT.cyan, col2: HOT.white }); }
      break;
    case 'boy': // welding sparks + low dust
      for (let i = 0; i < n(8); i++) { const a = dir + rnd(-1.2, 1.2); sh(i % 3 ? K.spark : HOT.white, Math.cos(a) * rnd(8, 14), Math.sin(a) * rnd(8, 14) + 2, { size: .04, life: .5, g: 14, drag: .4, st: .5 } as never); }
      for (let i = 0; i < n(2); i++) fx.shard(q.set(p.x, .08, p.z), v.set(rnd(-2, 2), rnd(.6, 1.6), 0), { col: HOT.dust, size: .11, life: .5, g: 3, drag: 3 });
      break;
    case 'lola': // branching cyan streaks + pink dots
      for (let i = 0; i < n(4); i++) sl(dir + rnd(-.9, .9), HOT.cyan, { size: rnd(.9, 1.6), thick: .1, sweep: .8, life: .2 });
      for (let i = 0; i < n(4); i++) sh(HOT.pink, rnd(-3, 3), rnd(-1, 3), { size: .06, life: .5, g: 2, drag: 2 });
      break;
    case 'mayor': // bills floating down + gold ring
      for (let i = 0; i < n(6); i++) sh(i % 2 ? K.bill : HOT.gold, rnd(-2, 2), rnd(1, 3), { size: .15, life: 1, g: 2, drag: 3, sp: 6 });
      fx.put(fx.rings, p, { size: 1.3 * z * scale, col: HOT.gold, life: .3, thick: .3 });
      break;
    case 'tomas': // amber droplets + foam + turquoise bits
      for (let i = 0; i < n(5); i++) sh(K.amber, rnd(-3, 3) + cs * 3, rnd(3, 7) + sn, { size: .08, life: .7, g: 10, drag: .6 });
      for (let i = 0; i < n(3); i++) sh(K.foam, rnd(-2, 2), rnd(1, 3), { size: .05, life: .5, g: 3, drag: 2 });
      for (let i = 0; i < n(2); i++) sh(K.turq, rnd(-2.5, 2.5), rnd(1, 4), { size: .08, life: .6, g: 6, drag: 1 });
      break;
  }
}
