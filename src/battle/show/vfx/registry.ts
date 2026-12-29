import * as THREE from 'three';
import { KITS } from '../../rules/rules';
import type { Joint } from '../fighter';
import type { Fx } from '../fx';
import { HOT } from '../looks';
import { FX as B } from './boy-lola-mayor-tomas';
import { FX as A } from './marites-hoardencia-suga-promptita';

/** silhouettes: what the hit looks like, not just its colour */
export type ImpactStyle = 'crescent' | 'streak' | 'ring' | 'fan' | 'radial' | 'brackets' | 'stamp' | 'scatter' | 'shock' | 'ribbon' | 'flash' | 'swirl' | 'layers';
export type Debris = 'petals' | 'paper' | 'coins' | 'pixels' | 'dice' | 'receipts' | 'labels';
export interface MoveFx {
  /** short effect when the move starts (never on a miss) */ startup?: ImpactStyle;
  /** weapon trail on a joint, and overrides for the swing arc */ trail?: { joint: Joint; w?: number }; slash?: { sq?: number; thick?: number; sweep?: number; size?: number };
  impact: ImpactStyle; debris?: Debris; /** screen shake on heavy contact */ camera?: number; /** colours: [main, edge] */ col?: [string, string];
}
const C = (h: string) => new THREE.Color(h).multiplyScalar(2), rnd = (a: number, b: number) => a + Math.random() * (b - a), V = THREE.Vector3;
const PAL: Record<string, [string, string]> = { marites: ['#a98aff', '#ff9ad0'], hoardencia: ['#d8283c', '#ffb52e'], 'suga-roll': ['#ffc13a', '#e0302a'], promptita: ['#5fe4ff', '#ffffff'] };
const DEB: Record<string, Debris> = { marites: 'petals', hoardencia: 'paper', 'suga-roll': 'coins', promptita: 'pixels' };
/** per-category defaults, so no move is ever without a look */
export const DEF: Record<string, MoveFx> = { Attack: { impact: 'streak', trail: { joint: 'foreR' } }, Special: { impact: 'fan' }, Super: { impact: 'layers', camera: .4 }, Defense: { impact: 'scatter' }, Movement: { impact: 'scatter' }, Control: { impact: 'scatter' } };
export const REG: Record<string, MoveFx> = { ...A, ...B };
export const keyOf = (who: string, id: string) => `${who}.${id}`;
/** explicit entry, else the category default (in the fighter's colours) */
export function fxFor(who: string, id: string): MoveFx {
  const cat = KITS[who]?.moves.find(m => m.id === id)?.cat ?? 'Attack';
  return { ...DEF[cat], col: PAL[who], debris: DEB[who], ...REG[keyOf(who, id)] };
}

/** draw one style at p, facing angle dir, power pw. Pooled primitives only; honours fx.still / fx.much. */
export function drawStyle(fx: Fx, s: ImpactStyle, m: MoveFx, p: THREE.Vector3, dir: number, pw: number, startup = false) {
  if (fx.still) return;
  const [c0, c1] = (m.col ?? ['#ffc13a', '#ffffff']).map(C), z = (startup ? .7 : 1) * (pw > .6 ? 1.3 : 1), W = HOT.white;
  const sl = (ang: number, a = c0, o: { size?: number; sweep?: number; thick?: number; sq?: number; life?: number; a0?: number; at?: THREE.Vector3; wait?: number } = {}) => fx.put(fx.slashes, o.at ?? p, { size: (o.size ?? 1.3) * z, ang, a0: o.a0 ?? -1.4, sweep: o.sweep ?? 2.6, thick: o.thick ?? .3, sq: o.sq ?? .1, life: o.life ?? .2, col: a, col2: W, wait: o.wait });
  switch (s) {
    case 'crescent': sl(dir, c0, { sq: .6, thick: .5, sweep: 3, size: 1.5, life: .26 }); sl(dir + .25, c1, { sq: .55, thick: .25, sweep: 2.4, size: 1.2, life: .22, wait: .03 }); break;
    case 'streak': sl(dir, c0, { size: 2, sweep: 1, thick: .18, a0: -.5, life: .16 }); fx.put(fx.wedges, p, { size: .5 * z, ang: dir, col: W, col2: c0, life: .12 }); break;
    case 'ring': fx.put(fx.rings, p, { size: 1.3 * z, col: c0, life: .3, thick: .35 }); fx.put(fx.rings, p, { size: .8 * z, col: W, life: .22, thick: .5, wait: .04 }); break;
    case 'fan': for (let i = 0; i < 5; i++) sl(dir + (i - 2) * .36, i % 2 ? c1 : c0, { size: 1.6, thick: .12, sweep: 1.4, life: .24 }); break;
    case 'radial': for (let i = 0; i < 3; i++) fx.put(fx.wedges, p, { size: (1.6 + i * .5) * z, ang: i * 1.1, col: i ? W : c0, col2: c1, life: .3, wait: i * .04 }); fx.put(fx.rings, p, { size: 2.2 * z, col: c0, life: .4, thick: .4 }); break;
    case 'brackets': for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; sl(a + Math.PI / 2, k % 2 ? c1 : c0, { size: .5 * z, a0: -.5, sweep: 1, thick: .08, life: .24, at: new V(p.x + Math.cos(a) * .55 * z, p.y + Math.sin(a) * .55 * z, p.z) }); } fx.put(fx.wedges, p, { size: .45, ang: dir, col: W, col2: c0, life: .09 }); break;
    case 'stamp': fx.put(fx.wedges, p, { size: 1.5 * z, ang: dir, col: c0, col2: c1, life: .28 }); fx.put(fx.rings, p, { size: 1.1 * z, col: c1, life: .3, thick: .6 }); for (let i = 0; i < Math.ceil(8 * fx.much); i++) { const a = rnd(0, 6.28); fx.shard(new V(p.x + Math.cos(a) * 1.6, p.y + Math.sin(a) * 1.6, p.z), new V(-Math.cos(a) * 5, -Math.sin(a) * 5, 0), { col: i % 2 ? c1 : c0, size: .1, life: .3, g: 0, drag: 1 }); } break;
    case 'scatter': fx.burst(p, 8, { v: 6, col: [c0, c1, W], size: .05, life: .35, g: 3 }); break;
    case 'shock': for (let i = 0; i < 3; i++) fx.put(fx.rings, new V(p.x + rnd(-.25, .25), p.y + rnd(-.2, .25), p.z), { size: .35 * z, col: i ? c1 : W, life: .18, thick: .5, wait: i * .04 }); break;
    case 'ribbon': sl(dir, c0, { size: 2.2, thick: .14, sweep: 4, sq: .3, life: .32 }); fx.put(fx.rings, p, { size: .6 * z, col: W, life: .14, thick: .6 }); break;
    case 'flash': fx.put(fx.wedges, p, { size: 1.1 * z, ang: dir, col: W, col2: c0, life: .1 }); sl(dir, W, { size: 1.4, thick: .15, sweep: .8, a0: -.4, life: .1 }); break;
    case 'swirl': for (let i = 0; i < 6; i++) sl(i * 1.05, i % 2 ? c1 : c0, { size: 1.8, a0: -2.6, sweep: 5, thick: .5, sq: .5, life: .4, wait: i * .035 }); break;
    case 'layers': for (let i = 0; i < 3; i++) sl(dir + (i - 1) * .5, i === 1 ? W : c0, { size: 2.2 + i * .3, thick: .35, sq: .5, sweep: 3.2, life: .3 + i * .05, wait: i * .05 }); fx.put(fx.rings, p, { size: 3 * z, col: c1, life: .45, thick: .4 }); break;
  }
}
/** debris that goes with the style: petals float, paper flutters, coins fall, pixels snap */
export function drawDebris(fx: Fx, d: Debris | undefined, m: MoveFx, p: THREE.Vector3, dir: number, pw: number) {
  if (!d || fx.still) return; const [c0, c1] = (m.col ?? ['#ffc13a', '#ffffff']).map(C), n = Math.round(6 + pw * 8);
  const o: Record<Debris, Parameters<Fx['burst']>[2]> = {
    petals: { v: 3, col: [c0, c1], size: .09, life: 1, g: .8, drag: 1.5, sp: 3, up: 1.5 }, paper: { v: 5, col: [c0, c1], size: .16, life: .9, g: 1.2, drag: 4, sp: 8, up: 1 }, receipts: { v: 4, col: [HOT.white, c1], size: .14, life: 1, g: 1, drag: 3, sp: 9, up: 1.5 },
    labels: { v: 4, col: [c1, HOT.gold], size: .12, life: .8, g: 1.5, drag: 3, sp: 6, up: 1 }, coins: { v: 5, col: [HOT.gold, c1], size: .1, life: .8, g: 12, drag: .5, sp: 14, up: 5 },
    dice: { v: 7, col: [HOT.white, c1], size: .1, life: .7, g: 10, drag: .6, sp: 12, up: 3 }, pixels: { dir, wide: 2, v: 9, col: [c0, HOT.white], size: .06, life: .4, g: 0, drag: 4 },
  }; fx.burst(p, n, o[d]);
}
/** one call for the whole hit look of a move (hits only, never misses) */
export function impactFx(fx: Fx, who: string, id: string, p: THREE.Vector3, dir: number, pw: number) {
  const m = fxFor(who, id); drawStyle(fx, m.impact, m, p, dir, pw); drawDebris(fx, m.debris, m, p, dir, pw); if (m.camera && pw > .6 && !fx.still) fx.shake = Math.max(fx.shake, m.camera);
}
