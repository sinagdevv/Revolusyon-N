import * as THREE from 'three';
import type { Engine, Stage } from '../engine';
import { loadModel } from '../assets';
import { WetGround } from '../ground';
import { Spring } from '../spring';
import { sound } from '../sound';
import { FighterModel } from '@/battle/show/model';
import { useSettings, type Quality } from '@/state/settings';
import type { ArenaId } from '@/state/match';
import { latest } from './stages/latest';
import { sample, type Shot } from './stages/preview';
import { stageDef } from './stages';
import type { HitLevel, StageDef, StageHost, V3 } from './stages/types';

const clamp = THREE.MathUtils.clamp, QSCALE: Record<Quality, number> = { low: .4, medium: .7, high: 1 };
/** One place to fight: built from a StageDef, with its light and moving parts. The fight runs along x at z = 0. */
export class Arena implements StageHost {
  /** how many arenas exist right now (for leak checks) */ static live = 0;
  readonly scene = new THREE.Scene(); readonly own: { dispose(): void }[] = []; readonly jump: THREE.Object3D[] = []; private floor: WetGround | null = null; private ticks: ((t: number, still: boolean) => void)[] = [];
  /** how hard the last big hit still shakes the place, fading to 0 */ private _hit = 0; private lv: HitLevel = 0; private _lights: [THREE.PointLight, number][] | null = null; private seen = 0; private q: Quality | null = null; private gone = false;
  /** camera for looking at the place, at a 16:9 window */
  eye = new THREE.Vector3(0, 2.1, 10); aim = new THREE.Vector3(0, 2.6, -6); fov = 46;
  static async load(id: ArenaId) { const def = await stageDef(id), models = await Promise.all(def.models.map(async p => (await loadModel(p)).scene)); return new Arena(def, models); }
  private constructor(readonly def: StageDef, models: THREE.Group[]) { Arena.live++; this.id = def.id; def.build(this, models); }
  readonly id: ArenaId;
  get settings() { return useSettings.getState(); } get quality() { return this.settings.quality; } get reducedMotion() { return this.settings.reducedMotion; }
  get hit() { return this._hit; } get level(): HitLevel { return this._hit ? this.lv : 0; }
  get lights() { return this._lights ??= this.scene.children.flatMap(o => (o as THREE.PointLight).isPointLight ? [[o as THREE.PointLight, (o as THREE.PointLight).intensity] as [THREE.PointLight, number]] : []); }
  tick(fn: (t: number, still: boolean) => void) { this.ticks.push(fn); }
  /** particles setting (0..1) trims counts a little more; unset (or 1) leaves them as the quality tier set them */
  scale(n: number) { const p = this.settings.particles; return Math.max(1, Math.round(n * QSCALE[this.quality] * (typeof p === 'number' ? .5 + .5 * Math.min(1, Math.max(0, p)) : 1))); }
  /** crowd density 0..1: the farthest crowd clusters are hidden (culled, not deleted), nearest kept, so the place is never empty. Re-applied only when the setting changes */
  private cr: THREE.Object3D[] | null = null; private crK = -1;
  private crowd(k: number) {
    if (k === this.crK) return; this.crK = k;
    const c = this.cr ??= this.jump.filter(o => o.userData.crowd).map(o => [o, new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).length()] as const).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    const keep = Math.min(c.length, Math.max(Math.min(2, c.length), Math.ceil(c.length * k))); c.forEach((o, i) => { o.visible = i < keep; });
  }
  view(eye: V3, aim: V3, fov: number) { this.eye.set(...eye); this.aim.set(...aim); this.fov = fov; }
  base(bg: string, fog: string, k: number, sky?: THREE.Mesh) { const s = this.scene; s.background = new THREE.Color(bg); s.fog = new THREE.FogExp2(fog, k); if (sky) { this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky); } }
  ground(map: THREE.Texture, w: number, d: number, z: number, wet: number, o: THREE.MeshStandardMaterialParameters = {}) { const g = this.floor = new WetGround(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z), map, wet, o); this.scene.add(g.mesh); return g; }
  /** the place reacts to a blow: 1 for a heavy hit, 2 for a super */
  jolt(k: number) { this._hit = Math.max(this._hit, k); this.lv = k >= 1.5 ? 3 : k >= .9 ? 2 : 1; }
  /** the same, by level (1 minor, 2 heavy, 3 finishing); also runs the stage's own reaction */
  impact(level: 1 | 2 | 3) { this.jolt([0, .4, 1, 2][level]); this.def.reactions?.(this, level); }
  private react(dt: number, t: number, still: boolean) {
    if (!this._hit) return; this._hit = this._hit < .02 ? 0 : this._hit * Math.exp(-dt * 2.6); const h = Math.min(1, this._hit);
    // lights: a dip that stutters back; with reduced motion only a gentle dip
    this.lights.forEach(([l, b], i) => { const f = still ? .15 : .5 + .5 * Math.sin(t * (37 + i * 5)) * Math.sin(t * 13 + i * 2); l.intensity = b * (1 - h * f * .85); });
    if (!still) this.jump.forEach((g, i) => { g.position.y = Math.abs(Math.sin(t * 17 + i)) * .07 * h; g.rotation.z = Math.sin(t * 23 + i * 2) * .012 * h; });
  }
  private last = 0;
  update(e: Engine, t: number, dt = Math.min(.05, Math.max(0, t - this.last))) {
    this.last = t; this.seen += dt; const q = e.settings.quality; if (q !== this.q) { this.q = q; this.def.quality?.[q]?.(this); }
    this.crowd(typeof e.settings.crowd === 'number' ? e.settings.crowd : 1); this.react(dt, this.seen, e.settings.reducedMotion); this.ticks.forEach(f => f(t, e.settings.reducedMotion)); if (this.floor) { this.floor.on = q !== 'low'; this.floor.reflect(e.gl, this.scene, e.cam); }
  }
  dispose() { if (this.gone) return; this.gone = true; Arena.live--; this.floor?.dispose(); this.scene.traverse(o => { const l = o as THREE.DirectionalLight; if (l.isLight) { l.shadow?.map?.dispose(); l.dispose?.(); } }); this.own.forEach(o => o.dispose()); }
}
/** Arena select: the live preview of the highlighted stage through its own cinematic camera, with the two chosen fighters already squaring up. */
export class Arenas implements Stage {
  private cur: Arena | null = null; private empty = new THREE.Scene(); private cache = new Map<ArenaId, { a: Arena; at: number; warm: boolean; busy?: boolean }>(); private pend = new Map<ArenaId, Promise<Arena>>(); private req = latest(); private want: ArenaId | null = null; private pinned: ArenaId | null = null; private use = 0;
  private at: { m: FighterModel; side: number }[] = []; private job = 0; private zoom = new Spring(0); private look = new THREE.Vector3(); private pt = 0; private shot: Shot = { eye: [0, 0, 0], aim: [0, 0, 0], fov: 50 }; private subs = new Set<() => void>(); private waiting: Promise<boolean> | null = null; private frozen: Shot | 'thumb' | null = null; private hold: number | null = null;
  picked = false;
  static async load(e: Engine) { return new Arenas(e); }
  private constructor(private e: Engine) { this.empty.background = new THREE.Color('#06090d'); }
  get scene() { return (this.cur ?? { scene: this.empty }).scene; }
  /** the stage the highlight is on (it may still be loading) */ get current() { return this.want ?? 'malacanan' as ArenaId; }
  /** the stage whose live scene is on screen right now */ get live() { return this.cur?.id ?? null; }
  /** how many Arena instances this holder keeps (cache included) */ get held() { return this.cache.size; }
  /** true when this stage is built and warmed, so showing it is instant (no loading cover needed) */ warm(id: ArenaId) { return !!this.cache.get(id)?.warm; }
  /** Arena instances alive right now, everywhere (leak check) */ get count() { return Arena.live; }
  /** be told when the live stage changes */ subscribe(fn: () => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }
  private emit() { this.subs.forEach(f => f()); }
  /** start the select screen on a stage */
  enter(id: ArenaId) { this.picked = false; this.pinned = null; this.zoom.set(0); this.e.post.reset(.1, 180, 60, this.e.cam); void this.show(id, true); }
  /** puts the two chosen fighters in the arena */
  async fighters(p1: string, p2: string) {
    const job = ++this.job; this.clear(); const ms = await Promise.all([FighterModel.load(p1), FighterModel.load(p2)]); if (job !== this.job) return ms.forEach(m => m.dispose());
    ms.forEach((m, k) => { const side = k ? 1 : -1; m.root.position.set(side * 1.75, 0, 0); m.root.rotation.y = -side * 1.15; m.light(.5); m.tint(k === 1 && p1 === p2); m.play('Idle', { loop: true, fade: 0, at: k * .4 }); this.at.push({ m, side }); }); this.seat();
  }
  private seat() { if (this.cur) for (const a of this.at) this.cur.scene.add(a.m.root); }
  private clear() { this.at.forEach(a => a.m.dispose()); this.at = []; }
  /** loads (once) and builds a stage; concurrent calls share the work */
  private ensure(id: ArenaId) {
    const hit = this.cache.get(id); if (hit) return Promise.resolve(hit.a);
    let p = this.pend.get(id); if (!p) { p = Arena.load(id).then(a => { this.pend.delete(id); this.cache.set(id, { a, at: ++this.use, warm: false }); return a; }, x => { this.pend.delete(id); throw x; }); this.pend.set(id, p); } return p;
  }
  /** keep the live stage, the confirmed one and the most recently used other one; free the rest */
  private trim() { const keep = new Set<ArenaId | null>([this.cur?.id ?? null, this.pinned, this.want]), rest = [...this.cache].filter(([k, v]) => !keep.has(k) && !v.busy).sort((a, b) => b[1].at - a[1].at); rest.slice(1).forEach(([k, v]) => { v.a.dispose(); this.cache.delete(k); }); }
  /**
   * Highlight a stage: its live scene replaces the current one with a brush wipe once it is ready. Newer calls make older ones stale.
   * Resolves true when this stage is live, false when something newer took over (or it failed).
   */
  show(id: ArenaId, first = false): Promise<boolean> {
    if (id === this.want && this.waiting) return this.waiting; this.want = id; const tok = this.req.begin(), cold = !this.warm(id);
    const run = async () => {
      if (cold && !first) { await new Promise(r => setTimeout(r, 160)); if (!this.req.live(tok)) return false; }   // a burst of presses builds only the stage it comes to rest on
      let a: Arena; try { a = await this.ensure(id); } catch (x) { console.error(x); return false; } if (!this.req.live(tok)) { this.trim(); return false; }
      const c = this.cache.get(id)!; if (!c.warm) { c.busy = true; try { await this.e.warm(a.scene); } catch (x) { console.error(x); } c.warm = true; c.busy = false; if (!this.req.live(tok)) { this.trim(); return false; } }
      c.at = ++this.use; if (this.cur !== a) { if (this.cur && !first && !cold) this.e.brush(.4); this.cur = a; this.pt = 0; this.seat(); this.emit(); } sound.ambience(a.def.ambience); this.trim(); return true;
    };
    return this.waiting = run();
  }
  /** a still camera inside the scene, for rendering thumbnails; null goes back to the moving preview */
  freeze(s: Shot | 'thumb' | null) { this.frozen = s; }
  /** stops the preview at a loop time (seconds) for stills; null lets it run */
  /** loop length of a loaded stage, seconds */ duration(id: ArenaId) { return this.cache.get(id)?.a.def.preview.at(-1)?.t ?? 0; }
  seek(t: number | null) { this.hold = t; }
  update(dt: number, t: number) {
    const { e } = this, cam = e.cam, u = e.post.u, still = e.settings.reducedMotion, a = this.cur; u.lines.value = u.radial.value = u.fade.value = 0;
    if (a) {
      this.pt += still ? 0 : dt; const s = sample(a.def.preview, this.hold ?? this.pt, this.shot), fz = this.frozen === 'thumb' ? a.def.thumb ?? s : this.frozen, f = fz ?? s, tall = clamp(1.7 / cam.aspect, 1, 2.4), z = this.zoom.to(this.picked ? 1 : 0, 1.2, dt), k = smooth(clamp(z, 0, 1));
      // the cinematic camera; when the stage is confirmed it eases into the fight's own framing and pushes toward the fighters
      cam.fov = clamp((f.fov + (a.fov - f.fov) * k) * (1 + (tall - 1) * .3), 40, 68);
      cam.position.set(f.eye[0] + (a.eye.x - f.eye[0]) * k, f.eye[1] + (a.eye.y - f.eye[1]) * k, f.eye[2] + (a.eye.z - f.eye[2]) * k); this.look.set(f.aim[0] + (a.aim.x - f.aim[0]) * k, f.aim[1] + (a.aim.y - f.aim[1]) * k, f.aim[2] + (a.aim.z - f.aim[2]) * k);
      cam.position.z += (tall - 1) * 3 - z * 3; cam.position.y -= z * .4; this.look.y -= z * 1.3; cam.lookAt(this.look); cam.updateProjectionMatrix(); a.update(e, t, dt);
    }
    for (const f of this.at) f.m.update(dt);
  }
  /** the place itself, for the fight to happen in. It stays alive (pinned) until the next `enter` */
  place(id: ArenaId) { const c = this.cache.get(id); if (!c) throw new Error(`stage ${id} is not loaded`); this.pinned = id; return c.a; }
  leave() { this.job++; this.clear(); }
  dispose() { this.req.begin(); this.leave(); this.cache.forEach(c => c.a.dispose()); this.cache.clear(); this.cur = null; this.subs.clear(); }
}
const smooth = (t: number) => t * t * (3 - 2 * t);
