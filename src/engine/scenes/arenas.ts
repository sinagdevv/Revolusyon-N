import * as THREE from 'three';
import type { Engine, Stage } from '../engine';
import { loadModel } from '../assets';
import { paint, rng, tex } from '../paint';
import { GLOW, WetGround } from '../ground';
import { Spring } from '../spring';
import { FighterModel } from '@/battle/show/model';
import type { ArenaId } from '@/state/match';
import { nightSky } from './barangay';
import { dress, keyLight, lamp } from './set';
import { glowMat } from './traffic';

const clamp = THREE.MathUtils.clamp;
/** One place to fight: its set, light and moving parts. The fight runs along x at z = 0. */
export class Arena {
  readonly scene = new THREE.Scene(); private own: { dispose(): void }[] = []; private ground!: WetGround; private tick: ((t: number, still: boolean) => void)[] = [];
  /** how hard the last big hit still shakes the place, fading to 0 */ private hit = 0; private lights: [THREE.PointLight, number][] | null = null; private seen = 0; private jump: THREE.Object3D[] = [];
  /** camera for looking at the place, at a 16:9 window */
  eye = new THREE.Vector3(0, 2.1, 10); aim = new THREE.Vector3(0, 2.6, -6); fov = 46;
  static async load(id: ArenaId) { const [set, traf] = await Promise.all([loadModel(`/models/scenes/${id}.glb`), id === 'kanto' ? loadModel('/models/scenes/traffic.glb') : null]); return new Arena(id, set.scene, traf?.scene); }
  private constructor(readonly id: ArenaId, set: THREE.Group, traf?: THREE.Group) { this[id](set, traf); }
  /** the place reacts to a blow: 1 for a heavy hit, 2 for a super */
  jolt(k: number) { this.hit = Math.max(this.hit, k); }
  private react(dt: number, t: number, still: boolean) {
    this.lights ??= this.scene.children.flatMap(o => (o as THREE.PointLight).isPointLight ? [[o as THREE.PointLight, (o as THREE.PointLight).intensity] as [THREE.PointLight, number]] : []);
    if (this.hit < .01 && !this.hit) return; this.hit = this.hit < .02 ? 0 : this.hit * Math.exp(-dt * 2.6); const h = Math.min(1, this.hit);
    // lights: a dip that stutters back; with reduced motion only a gentle dip
    this.lights.forEach(([l, b], i) => { const f = still ? .15 : .5 + .5 * Math.sin(t * (37 + i * 5)) * Math.sin(t * 13 + i * 2); l.intensity = b * (1 - h * f * .85); });
    if (!still) this.jump.forEach((g, i) => { g.position.y = Math.abs(Math.sin(t * 17 + i)) * .07 * h; g.rotation.z = Math.sin(t * 23 + i * 2) * .012 * h; });
  }
  private base(bg: string, fog: string, k: number, sky?: THREE.Mesh) { const s = this.scene; s.background = new THREE.Color(bg); s.fog = new THREE.FogExp2(fog, k); if (sky) { this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky); } }
  private floor(map: THREE.Texture, w: number, d: number, z: number, wet: number, o: THREE.MeshStandardMaterialParameters = {}) { this.ground = new WetGround(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z), map, wet, o); this.scene.add(this.ground.mesh); }

  private malacanan(set: THREE.Group) {
    const s = this.scene; this.base('#0f2833', '#17404a', .011, nightSky('#0a1c28', '#174450', '#4a8482')); s.add(dress(set, this.own, { glow: 1.5 })); this.floor(paving(), 60, 44, -2, .7);
    s.add(new THREE.HemisphereLight('#6fa6b4', '#4a3428', .75), keyLight('#9fd0dc', 1.5, [16, 22, 16], 26)); for (const x of [-17, -8.5, 0, 8.5, 17]) s.add(lamp('#ffb45a', 34, 15, [x, 2.4, -8.6])); s.add(lamp('#ffd08a', 34, 20, [0, 8.5, -3]), lamp('#6fe0e8', 16, 8, [-8.5, 1.6, -5.6]));
    // the fountain: water thrown up from the bowl, falling back in arcs
    const g = new THREE.PlaneGeometry(.05, .2), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, 1.15, 1.2), side: THREE.DoubleSide }), n = 170, w = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); w.frustumCulled = false; w.layers.enable(GLOW); s.add(w); this.own.push(g, m, w);
    this.tick.push((t, still) => { for (let i = 0; i < n; i++) { const top = i % 3 === 0, a = i * 2.39996, k = ((still ? 0 : t) * (top ? .8 : .95) + i * .618) % 1, r = top ? k * .55 : 1.12 + k * .55, up = still ? 1 : 1 + this.hit * .75, y = top ? 2.55 + 3.2 * k * (1 - k) * 1.3 * up - k * .75 : 1.78 - 1.15 * k * k + (up - 1) * k * (1 - k) * 2; o.position.set(-8.5 + Math.cos(a) * r, y, -7 + Math.sin(a) * r); o.rotation.y = -a; o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.instanceMatrix.needsUpdate = true; });
    this.eye.set(0, 1.9, 9.6); this.aim.set(0, 3.7, -10); this.fov = 56;
  }
  private datacenter(set: THREE.Group) {
    const s = this.scene; this.base('#0a1216', '#1c3038', .018); s.add(dress(set, this.own, { glow: 1.35 })); this.floor(hall(), 56, 34, -2, 1.15, { roughness: .4 });
    s.add(new THREE.HemisphereLight('#cfe6f0', '#38424a', 1.15), keyLight('#e6f4ff', 1.9, [5, 20, 9], 22)); for (const x of [-15, -5, 5, 15]) s.add(lamp('#d8efff', 32, 14, [x, 5.6, 0])); s.add(lamp('#38a8ff', 30, 12, [-8, 1.6, -6.4]), lamp('#38a8ff', 30, 12, [8, 1.6, -6.4]));
    // sparks out of the racks after a big hit
    const sg = new THREE.PlaneGeometry(.035, .22), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 2.4), side: THREE.DoubleSide, fog: false }), n = 84, w = new THREE.InstancedMesh(sg, sm, n), o = new THREE.Object3D(); w.frustumCulled = false; w.layers.enable(GLOW); w.visible = false; s.add(w); this.own.push(sg, sm, w); let from = -9;
    this.tick.push((t, still) => {
      if (this.hit > .9 && t - from > .9 && !still) from = t; const age = t - from; w.visible = age < .9 && !still; if (!w.visible) return;
      for (let i = 0; i < n; i++) { const side = i % 4, a = i * 2.399, v = 1.5 + i % 7 * .5, k = Math.max(0, age - i % 5 * .05), life = Math.max(0, 1 - k / .8), vx = Math.cos(a) * v, vy = Math.abs(Math.sin(a)) * v + 1; o.position.set([-8.6, -3.4, 3.4, 8.6][side] + vx * k, Math.max(.05, 2.4 + side % 2 * .5 + vy * k - 6.5 * k * k), -5.2 + Math.sin(a * 3) * k * 2); o.rotation.z = Math.atan2(vy - 13 * k, vx) - Math.PI / 2; o.scale.setScalar(life); o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.instanceMatrix.needsUpdate = true;
    });
    this.eye.set(0, 1.9, 8.8); this.aim.set(0, 1.9, -6); this.fov = 50;
  }
  private kanto(set: THREE.Group, traf?: THREE.Group) {
    const s = this.scene; this.base('#20414a', '#2c5058', .014, nightSky('#12303a', '#34646a', '#b07a5a')); s.add(dress(set, this.own, { glow: 1.45 })); this.floor(road(), 70, 60, -14, 1);
    s.add(new THREE.HemisphereLight('#7fb0bc', '#50302c', .85), keyLight('#ff9d6a', 1.9, [-18, 16, 14], 24), lamp('#ff8a3c', 55, 11, [9.6, 1.9, -4.8]), lamp('#ffc070', 40, 13, [-11, 2.6, -5]), lamp('#ff5a4a', 24, 12, [10.2, 5.4, -5]), lamp('#5fd0e0', 26, 14, [-6, 4, -12]), lamp('#ffb060', 40, 16, [1, 4, -20]));
    const parts = new Map<string, THREE.Mesh>(); traf?.traverse(o => { if ((o as THREE.Mesh).isMesh) parts.set(o.name, o as THREE.Mesh); }); const body = paint({ vertexColors: true, roughness: .5 }, { strength: .6 }), glow = glowMat(2.4); this.own.push(body, glow);
    for (const [k, c, x, z, ry] of [['jeep', '#d8d4c6', -3.6, -6.3, 1.32], ['trike', '#c8372c', 15.4, -4.2, -1.9], ['trike', '#2f6fa8', -13.6, -4.4, 1.9], ['trike', '#3f8a5a', -16.4, -4.7, 1.75], ['jeep', '#c8372c', 1.9, -19, 0], ['car', '#c9cdd0', -1.9, -27, Math.PI], ['bus', '#d6b24a', 2, -36, 0], ['moto', '#d6b24a', 5.2, -5.4, .5]] as const) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; if (z > -7) this.jump.push(g); for (const q of ['paint', 'rest', 'glow']) { const src = parts.get(`${k}_${q}`); if (!src) continue; let mt: THREE.Material = body; if (q === 'glow') mt = glow; if (q === 'paint') { const p = paint({ vertexColors: true, color: c, roughness: .5 }, { strength: .6 }); this.own.push(p); mt = p; } const m = new THREE.Mesh(src.geometry, mt); m.userData.shared = true; m.castShadow = m.receiveShadow = q !== 'glow'; if (q === 'glow') m.layers.enable(GLOW); g.add(m); } s.add(g);
    }
    // smoke off the grill
    const st = tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,205,160,.4)'); r.addColorStop(1, 'rgba(200,190,190,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), sg = new THREE.PlaneGeometry(1, 1), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }), w = new THREE.InstancedMesh(sg, sm, 14), o = new THREE.Object3D(); w.frustumCulled = false; s.add(w); this.own.push(st, sg, sm, w);
    this.tick.push((t, still) => { for (let i = 0; i < 14; i++) { const a = ((still ? 0 : t) * .13 + i / 14) % 1; o.position.set(9.4 + Math.sin(i * 2.1) * .8 + a * 1.4, 1.1 + a * 3.6, -5.7); o.scale.setScalar((.6 + a * 2.4) * Math.sin(a * Math.PI)); o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.instanceMatrix.needsUpdate = true; });
    this.eye.set(.6, 1.9, 9.4); this.aim.set(.8, 2.3, -8); this.fov = 50;
  }
  private last = 0;
  update(e: Engine, t: number, dt = Math.min(.05, Math.max(0, t - this.last))) { this.last = t; this.seen += dt; this.react(dt, this.seen, e.settings.reducedMotion); this.tick.forEach(f => f(t, e.settings.reducedMotion)); this.ground.on = e.settings.quality !== 'low'; this.ground.reflect(e.gl, this.scene, e.cam); }
  dispose() { this.ground.dispose(); this.own.forEach(o => o.dispose()); }
}

const LIST: ArenaId[] = ['malacanan', 'datacenter', 'kanto'];
/** Arena select: the camera whips sideways from one arena to the next, with the two chosen fighters already squaring up. */
export class Arenas implements Stage {
  private i = 0; private want = 0; private k = 1; private dir = 1; private at: { m: FighterModel; side: number }[] = []; private job = 0; private intro = 0; private zoom = new Spring(0); private look = new THREE.Vector3(); picked = false;
  static async load(e: Engine) { const a: Arena[] = []; for (const id of LIST) { const x = await Arena.load(id); await e.warm(x.scene); a.push(x); } return new Arenas(e, a); }
  private constructor(private e: Engine, private all: Arena[]) {}
  get scene() { return this.all[this.i].scene; }
  get current() { return LIST[this.want]; }
  enter(id: ArenaId = LIST[0]) { this.i = this.want = LIST.indexOf(id); this.k = 1; this.intro = this.e.settings.reducedMotion ? 1 : 0; this.picked = false; this.zoom.set(0); this.e.post.reset(.1, 180, 60, this.e.cam); this.seat(); }
  /** puts the two chosen fighters in the arena */
  async fighters(p1: string, p2: string) {
    const job = ++this.job; this.clear(); const ms = await Promise.all([FighterModel.load(p1), FighterModel.load(p2)]); if (job !== this.job) return ms.forEach(m => m.dispose());
    ms.forEach((m, k) => { const side = k ? 1 : -1; m.root.position.set(side * 1.75, 0, 0); m.root.rotation.y = -side * 1.15; m.light(.5); m.tint(k === 1 && p1 === p2); m.play('Idle', { loop: true, fade: 0, at: k * .4 }); this.at.push({ m, side }); }); this.seat();
  }
  private seat() { for (const a of this.at) this.scene.add(a.m.root); }
  private clear() { this.at.forEach(a => a.m.dispose()); this.at = []; }
  show(id: ArenaId) { const to = LIST.indexOf(id); if (to === this.want) return; this.dir = to > this.want ? 1 : -1; this.want = to; if (this.k >= 1) this.k = 0; else if (this.k > .5) this.k = 1 - this.k; }
  update(dt: number, t: number) {
    const { e } = this, cam = e.cam, u = e.post.u, still = e.settings.reducedMotion; this.intro = Math.min(1, this.intro + dt / 1.1);
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / (still ? .3 : .85)); if (this.k >= .5 && this.i !== this.want) { this.i = this.want; this.seat(); } }
    const a = this.all[this.i], p = this.k, out = p < .5 ? 4 * p * p * p : p >= 1 ? 0 : -4 * Math.pow(1 - p, 3), sw = still ? 0 : out * 2 * this.dir, tall = clamp(1.7 / cam.aspect, 1, 2.4), z = this.zoom.to(this.picked ? 1 : 0, 1.2, dt), m = still ? 0 : 1;
    cam.fov = clamp(a.fov * (1 + (tall - 1) * .3), 40, 68); cam.position.copy(a.eye); cam.position.z += (tall - 1) * 3 - z * 3 + (1 - smooth(this.intro)) * 2; cam.position.x += Math.sin(t * .17) * .7 * m + sw * 7; cam.position.y += Math.sin(t * .23) * .12 * m - z * .4; this.look.copy(a.aim); this.look.x += Math.sin(t * .17 + .6) * .3 * m + sw * 26; this.look.y -= z * 1.3; cam.lookAt(this.look); cam.updateProjectionMatrix();
    const sp = still ? 0 : Math.sin(p * Math.PI); u.lines.value = e.settings.screenFx ? sp * .75 : 0; u.ldir.value.set(this.dir, 0); u.radial.value = 0; u.fade.value = still ? 0 : p < 1 ? Math.pow(sp, 6) * .6 : 0;
    for (const f of this.at) f.m.update(dt); a.update(e, t);
  }
  /** the place itself, for the fight to happen in */
  place(id: ArenaId) { return this.all[LIST.indexOf(id)]; }
  leave() { this.job++; this.clear(); }
  dispose() { this.leave(); this.all.forEach(a => a.dispose()); }
}
const smooth = (t: number) => t * t * (3 - 2 * t);
/** pale stone slabs with a dark band where the fight happens */
function paving() {
  const R = rng(9), w = 2048, h = Math.round(w * 44 / 60), k = w / 60; return tex(w, h, g => { g.fillStyle = '#6d6f6a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 44; y += 1.1) for (let x = -1 + ((y / 1.1) & 1) * .8; x < 60; x += 1.6) { const v = 96 + R() * 34; g.fillStyle = `rgb(${v},${v * .99},${v * .92})`; g.fillRect(x * k + 1.5, y * k + 1.5, 1.6 * k - 3, 1.1 * k - 3); } g.fillStyle = 'rgba(60,84,80,.55)'; for (const z of [20.5, 27.2]) g.fillRect(0, z * k, w, .35 * k); });
}
/** polished floor with the red-orange walkway lines of the reference */
function hall() {
  const R = rng(19), w = 2048, h = Math.round(w * 34 / 56), k = w / 56; return tex(w, h, g => { g.fillStyle = '#7f898e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 200; i++) { g.fillStyle = R() < .5 ? `rgba(40,50,58,${R() * .16})` : `rgba(210,222,228,${R() * .12})`; g.fillRect(R() * w, R() * h, 40 + R() * 300, 4 + R() * 30); } g.fillStyle = 'rgba(40,50,56,.5)'; for (let x = 0; x < 56; x += 2) g.fillRect(x * k, 0, 1.5, h); for (let y = 0; y < 34; y += 2) g.fillRect(0, y * k, w, 1.5); g.fillStyle = '#d8482a'; for (const z of [14.6, 23.2]) g.fillRect(0, z * k, w, .16 * k); for (let x = 2; x < 56; x += 8) g.fillRect(x * k, 0, .14 * k, 14.6 * k); });
}
function road() {
  const R = rng(29), w = 2048, h = Math.round(w * 60 / 70), k = w / 70; return tex(w, h, g => { g.fillStyle = '#4c5863'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = R() < .5 ? `rgba(20,24,40,${R() * .3})` : `rgba(140,144,154,${R() * .14})`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * .4 - .2); g.fillRect(0, 0, 20 + R() * 180, 10 + R() * 80); g.restore(); } const z = (v: number) => (v + 44) * k, x = (v: number) => (v + 35) * k; g.fillStyle = 'rgba(236,230,214,.85)'; for (let i = -5; i < 6; i++) g.fillRect(x(i * 1.05 - .1), z(-8.6), .55 * k, 3 * k); for (let i = -14; i < 14; i++) g.fillRect(x(i * 2.6), z(4.6), 1.5 * k, .14 * k); g.fillStyle = '#d9a53a'; g.fillRect(x(.42), z(-44), .1 * k, 34 * k); g.fillRect(x(.68), z(-44), .1 * k, 34 * k); });
}
