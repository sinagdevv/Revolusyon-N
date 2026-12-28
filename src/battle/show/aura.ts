import * as THREE from 'three';
import { pixels } from '@/ui/pixels';
import { by, has, kit } from '../rules/rules';
import type { Effect, State } from '../rules/types';
import type { Fighter } from './fighter';
import type { Fx } from './fx';
import { HOT } from './looks';

const SYMBOL = { scatter: 'scatter', rumor: 'rumor3', temper: 'temper', charge: 'charge', token: 'token', tipsy: 'tipsy', stock: 'stock', fund: 'fund' };
/** colour of the sparks an effect gives off */
const SPARK: Partial<Record<Effect, THREE.Color>> = { overtime: HOT.fire, mecha: HOT.cyan, twin: HOT.teal, slow: HOT.beer, bound: HOT.red, blind: HOT.white, law: HOT.green };
/** What stays with a fighter between moves: passive symbols beside them, sparks from lasting effects, the smoke, the bodyguard, and the outline of a Generated skill on its way. */
export class Aura {
  readonly root = new THREE.Group(); private syms: THREE.Sprite[] = []; private n = 0; private on: Effect[] = []; private puffs: THREE.Sprite[] = []; private guard?: THREE.Object3D; private omen?: THREE.Object3D; private t = 0; private spark = 0; private smoke = 0; private gx = 0; private own: { dispose(): void }[] = []; private p = new THREE.Vector3(); private v = new THREE.Vector3(); private ghost = new THREE.MeshBasicMaterial({ color: HOT.teal, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  constructor(private f: Fighter, private i: number, private fx: Fx, color: string) {
    const map = new THREE.CanvasTexture(pixels(SYMBOL[kit(f.who).passive], color)); map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }); this.own.push(map, m, this.ghost);
    this.syms = [0, 1, 2].map(() => { const s = new THREE.Sprite(m); s.scale.setScalar(.19); s.renderOrder = 12; s.visible = false; return s; });
    const puff = fx.puff(); this.puffs = Array.from({ length: 9 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false, color: '#c9ccd6', opacity: 0 })); s.renderOrder = 18; s.visible = false; this.own.push(s.material); return s; }); this.root.add(...this.syms, ...this.puffs);
  }
  /** match what the rules say */
  sync(S: State) {
    const b = S.f[this.i]; this.n = b.stack; this.on = Object.keys(b.fx ?? {}) as Effect[]; this.guarded(has(b, 'guard')); this.f.mecha = has(b, 'mecha');
    if (this.omen) { this.root.remove(this.omen); this.omen = undefined; } const g = b.typing && by(b.who)[b.typing.id];
    if (g) { const o = this.omen = this.fx.things.get(this.f, g.style === 'wall' ? 'wall' : g.prop!); o.scale.setScalar(g.style === 'wall' ? .45 : .8); o.traverse(q => { if ((q as THREE.Mesh).isMesh) (q as THREE.Mesh).material = this.ghost; }); this.root.add(o); }
  }
  /** the bodyguard steps in, or has just taken a hit */
  guarded(on: boolean) { if (on === !!this.guard) return; if (this.guard) { this.root.remove(this.guard); this.guard = undefined; } else { this.guard = this.fx.things.get(this.f, 'guard'); this.gx = this.f.x + this.f.face * .2; this.root.add(this.guard); } }
  tick(dt: number, show: boolean, picking = false) {
    const { f, fx } = this; this.root.visible = show && f.root.visible; this.t += dt; const t = fx.still ? 0 : this.t, y = f.mid(this.p).y, back = -f.face;
    this.syms.forEach((s, k) => { s.visible = k < this.n; s.position.set(f.x + back * (.62 + (k % 2) * .16), f.y + 1.62 - k * .27 + Math.sin(t * 2 + k * 2) * .04, .15); });
    this.smoke += ((this.on.includes('smoke') ? 1 : 0) - this.smoke) * (1 - Math.exp(-dt * 4)); this.puffs.forEach((s, k) => { s.visible = this.smoke > .02; const a = (t * .22 + k / 9) % 1; s.position.set(f.x + Math.sin(k * 2.4 + t * .5) * .75, .25 + a * 2, .3 + Math.cos(k * 1.7) * .4); s.scale.setScalar(.7 + a * .9); s.material.opacity = Math.sin(a * Math.PI) * .5 * this.smoke; });
    if (this.guard) { this.gx += (f.x + f.face * .85 - this.gx) * (1 - Math.exp(-dt * 9)); fx.things.fade(picking ? .6 : 1); this.guard.scale.setScalar(.94); this.guard.position.set(this.gx, Math.abs(Math.sin(t * 1.3)) * .015, .12); this.guard.rotation.y = f.face > 0 ? 0 : Math.PI; }
    if (this.omen) { this.omen.position.set(f.x + f.face * .75, f.y + 1.75 + Math.sin(t * 2.4) * .06, .2); this.omen.rotation.y = f.face > 0 ? Math.PI / 2 : -Math.PI / 2; this.ghost.opacity = .34 + .16 * Math.sin(t * 7); }
    if (show && (this.spark += dt) > .09 && !fx.still) { this.spark = 0; for (const e of this.on) { const c = SPARK[e]; if (!c) continue; const a = Math.random() * 6.283; fx.shard(this.p.set(f.x + Math.cos(a) * .5, Math.max(.1, y - .7 + Math.random() * 1.2), Math.sin(a) * .4), this.v.set(0, 1.1 + Math.random(), 0), { col: c, size: .035, life: .55, g: -1, drag: 1, sp: 3 }); } }
  }
  dispose() { this.root.removeFromParent(); this.own.forEach(o => o.dispose()); }
}
