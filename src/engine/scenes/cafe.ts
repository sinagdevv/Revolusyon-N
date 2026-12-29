import * as THREE from 'three';
import type { Game } from '@/state/match';
import type { Engine, Stage } from '../engine';
import { loadModel } from '../assets';
import { GLOW, WetGround } from '../ground';
import { rng, tex } from '../paint';
import { fontsReady } from '../sheets';
import { Spring3 } from '../spring';
import { ARCH, Arch } from './arch';
import { nightSky, type Barangay } from './barangay';
import { dress, keyLight, lamp } from './set';
import { glowMat } from './traffic';

const ALL: Game[] = ['hintayan', 'suntukan'], clamp = THREE.MathUtils.clamp, TINT: Record<Game, string> = { hintayan: '#5fe0cc', suntukan: '#ff5040' };
interface Neon { m: THREE.Mesh; y: number; z: number; mat: THREE.MeshBasicMaterial; lamp: THREE.PointLight; box: THREE.Box3; lit: number }
/** The coffee shop at the end of the eskinita. The two neon signs in its windows choose the game; the way on is to the right, down the street. */
export class Cafe implements Stage {
  readonly scene = new THREE.Scene(); private own: { dispose(): void }[] = []; private ground: WetGround; private signs = {} as Record<Game, Neon>; hover: Game | null = null; private pick: Game | null = null;
  private pos = new Spring3(); private look = new Spring3(); private goal = new THREE.Vector3(); private goalLook = new THREE.Vector3(); private from = new THREE.Vector3(); private fromLook = new THREE.Vector3(); private pointer = new THREE.Vector2(); private lean = new THREE.Vector2(); private drift = 0; private v = new THREE.Vector3(); private flyT = -1; private x = 0; private end?: () => void; private age = 0; private seen: Barangay | null = null; private dead = false; private steam: THREE.InstancedMesh; private o = new THREE.Object3D();
  /** the barangay, once it has loaded: it shows through the arch down the street, and the walk leads into it. Until then the walk slows down on its way */
  gate: Barangay | null = null; private arch: Arch; private dir = new THREE.Vector3();

  static async load(e: Engine) { const [g] = await Promise.all([loadModel('/models/scenes/cafe.glb'), fontsReady()]); const c = new Cafe(e, g.scene); await e.warm(c.scene); return c; }
  private constructor(private e: Engine, src: THREE.Group) {
    const s = this.scene; s.background = new THREE.Color('#0c1d28'); s.fog = new THREE.FogExp2('#17323c', .017); const sky = nightSky('#0a1a28', '#1a4450', '#5a6a66'), root = dress(src, this.own, { glow: 1.2 }); this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky, root); root.updateMatrixWorld(true);
    for (const id of ALL) { const m = root.getObjectByName(`sign_${id}`) as THREE.Mesh, mat = glowMat(1); m.material = mat; m.castShadow = m.receiveShadow = false; m.layers.enable(GLOW); this.own.push(mat); m.geometry.computeBoundingBox(); const box = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld), l = lamp(TINT[id], 8, 6, [(box.min.x + box.max.x) / 2, 1.7, 1.3]); s.add(l); this.signs[id] = { m, y: m.position.y, z: m.position.z, mat, lamp: l, box, lit: 0 }; }
    this.ground = new WetGround(new THREE.PlaneGeometry(68, 26).rotateX(-Math.PI / 2).translate(12, -.03, 12), street(), 1); s.add(this.ground.mesh);
    s.add(new THREE.HemisphereLight('#6a9cb0', '#3a2a24', .95), keyLight('#8fc0d0', 1.2, [-7, 16, 13], 14), lamp('#ffb466', 26, 9, [0, 2.7, -1.2]), lamp('#ffb466', 20, 8, [-3, 2.6, -1.4]), lamp('#ffb466', 20, 8, [3, 2.6, -1.4]), lamp('#ffc88a', 5, 7, [0, 3.0, 2.4]), lamp('#ffb45e', 7, 11, [0, 5.4, 5]), lamp('#ffb060', 34, 15, [14, 4, 6]), lamp('#ff9a48', 90, 24, [27, 5, 6.5]));
    this.arch = new Arch(); s.add(this.arch.root);
    // steam over the cups outside
    const map = tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,238,214,.34)'); r.addColorStop(1, 'rgba(255,238,214,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); this.steam = new THREE.InstancedMesh(g, m, 20); this.steam.frustumCulled = false; s.add(this.steam); this.own.push(map, g, m, this.steam);
    addEventListener('pointermove', this.onMove, { passive: true });
  }
  private onMove = (e: PointerEvent) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };
  /** call when this becomes the screen. `arrive` comes out of the eskinita at the speed the camera left it with */
  enter(arrive: boolean) { const still = this.e.settings.reducedMotion; this.e.post.reset(.1, 150, 40, this.e.cam); this.flyT = -1; this.end = undefined; this.pick = this.hover = null; this.age = arrive && !still ? 0 : 9; this.rest(); if (arrive && !still) { this.goal.set(-3.4, 1.5, this.goal.z + 9); this.goalLook.set(-1.2, 2.3, 0); } this.pos.set(this.goal); this.look.set(this.goalLook); if (arrive && !still) { this.pos.push(3, 0, -11); this.look.push(1.5, 0, 0); } }
  get flying() { return this.flyT >= 0 && !!this.end; }
  /** looks to the right, then walks off down the street */
  fly(pick: Game, done: () => void) { if (this.flying) return; this.pick = pick; this.hover = null; this.flyT = 0; this.end = done; this.x = this.pos.at.x; this.gate?.before(); this.seen = this.gate; this.from.copy(this.pos.at); this.fromLook.copy(this.look.at).sub(this.pos.at).normalize(); }
  /** a sign's rectangle in CSS pixels, or null while it can't be pressed */
  rect(id: Game, w: number, h: number) { const { box } = this.signs[id], c = this.e.cam, v = this.v; let a = 1e9, b = 1e9, d = -1e9, f = -1e9; for (let i = 0; i < 4; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, box.max.z).project(c); if (v.z > 1) return null; const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); f = Math.max(f, y); } return { x: a, y: b, w: d - a, h: f - b }; }
  private rest() { const c = this.e.cam, tall = c.aspect < 1.1; c.fov = clamp(40 * (1 + (1.6 / c.aspect - 1) * .3), 38, 64); const t = Math.tan(c.fov / 114.6), z = Math.max(7.4, 6 / (t * c.aspect)); this.goal.set(0, 1.75, z); this.goalLook.set(0, tall ? 2.5 : 2.28, 0); }
  update(dt: number, t: number) {
    const { e } = this, cam = e.cam, set = e.settings, still = set.reducedMotion, m = still ? 0 : 1, u = e.post.u; this.rest(); this.age += dt; this.lean.x += ((still ? 0 : this.pointer.x) - this.lean.x) * Math.min(1, dt * 2.4); this.lean.y += ((still ? 0 : this.pointer.y) - this.lean.y) * Math.min(1, dt * 2.4);
    ALL.forEach((id, i) => {
      // the tubes catch one after the other, with a stutter
      const p = this.signs[id], a = this.age - .75 - i * .4, wake = a < 0 ? .04 : a < .5 ? (Math.sin(a * 60) * Math.sin(a * 23) > -.1 ? 1 : .08) : 1, on = this.hover === id || (this.pick === id && (still || Math.sin(t * 38) > -.3)); p.lit += ((on ? 1 : 0) - p.lit) * Math.min(1, dt * 12); const hum = still ? 1 : 1 + Math.sin(t * 47 + i * 2) * .02, dim = this.pick && this.pick !== id || this.hover && this.hover !== id ? .5 : 1, k = (1.05 + p.lit * 1.05) * dim * wake * hum;
      p.mat.color.setScalar(k); p.m.position.y = p.y + (still ? 0 : Math.sin(t * 3.1 + i * 2) * .025 * p.lit); p.m.position.z = p.z + .08 * p.lit * (still ? 0 : 1); p.m.rotation.z = still ? 0 : Math.sin(t * 4.4 + i) * .01 * p.lit; p.lamp.intensity = (6 + 16 * p.lit) * dim * wake;
    });
    for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, a = ((still ? 0 : t) * .22 + i / 20) % 1; this.o.position.set(s * 3.1 + (i % 4 < 2 ? -.13 : .14) + Math.sin(a * 6 + i) * .04, .86 + a * .55, 1.75); this.o.scale.setScalar((.08 + a * .22) * Math.sin(a * Math.PI)); this.o.updateMatrix(); this.steam.setMatrixAt(i, this.o.matrix); } this.steam.instanceMatrix.needsUpdate = true;
    if (this.flyT < 0) { const hb = this.hover ? this.signs[this.hover].box : null; this.drift += ((hb && !still ? (hb.min.x + hb.max.x) / 2 * .06 : 0) - this.drift) * Math.min(1, dt * 2.2); this.goal.x += (Math.sin(t * .27) * .14 + this.lean.x * .3 + this.drift) * m; this.goalLook.x += this.drift * 1.4 * m; this.goal.y += (Math.sin(t * .37) * .04 - this.lean.y * .12) * m; const T = still ? .01 : 1.7; this.pos.to(this.goal, T, dt); this.look.to(this.goalLook, T, dt); u.zoom.value = set.screenFx ? clamp(-this.pos.speed.z * .003, 0, .05) : 0; }
    else {
      // first the head turns, and the feet follow a moment later; a step every third of a second
      const S = 5.4, left = ARCH.x - this.x; this.flyT += this.gate ? dt : dt * clamp((left - 1.6) / 4, 0, 1); if (this.gate !== this.seen) { this.gate?.before(); this.seen = this.gate; }
      const f = this.flyT, s = clamp(f / 1.75, 0, 1), turn = s * s * s * (s * (s * 6 - 15) + 10), g = Math.max(0, f - .8), walk = S * (g < 1.3 ? g * g / 2.6 : g - .65), /* a narrow screen stands far back, behind the houses across the street: come forward first */ side = this.from.z > 11 ? clamp(f / 1.5, 0, 1) : clamp(g / 2.2, 0, 1), go = Math.min(1, g / 1.3) * clamp((left - .3) / 3, 0, 1) * m, b = g * Math.PI * 3.1;
      const yaw0 = Math.atan2(this.fromLook.x, -this.fromLook.z), yaw = yaw0 + (Math.PI / 2 - yaw0) * turn, pitch = this.fromLook.y * (1 - turn) - .035 * turn;
      this.x = this.from.x + walk; this.pos.at.set(this.x, this.from.y + (1.7 - this.from.y) * turn + (Math.abs(Math.sin(b)) - .5) * .06 * go, this.from.z + (ARCH.z - this.from.z) * side * side * (3 - 2 * side) + Math.sin(b) * .035 * go);
      this.dir.set(Math.sin(yaw), pitch + Math.sin(b * 2) * .003 * go, -Math.cos(yaw)).normalize(); this.look.at.copy(this.dir).multiplyScalar(8).add(this.pos.at); u.zoom.value = 0; const town = this.gate, end = this.end;
      if (still && town && end) { this.end = undefined; return end(); }
      if (town) cam.fov += (town.lens(cam.aspect) - cam.fov) * turn;
      if (town && end && this.x > ARCH.x - .2) {   // under the arch: from here on it is the barangay itself, from the same spot at the same pace
        this.end = undefined; cam.updateProjectionMatrix(); this.arch.into(this.pos.at, town.gate); this.arch.turn(this.dir); e.swap(town, .35, true); town.walkIn(this.pos.at, this.dir, S); return end();
      }
    }
    cam.position.copy(this.pos.at); cam.lookAt(this.look.at); cam.updateProjectionMatrix(); if (this.flyT >= 0 && this.gate && this.end) this.arch.show(e, this.gate, cam, dt, t); this.ground.on = set.quality !== 'low'; this.ground.reflect(e.gl, this.scene, cam);
  }
  dispose() { if (this.dead) return; this.dead = true; this.arch.dispose(); removeEventListener('pointermove', this.onMove); this.ground.dispose(); this.own.forEach(o => o.dispose()); }
}
/** worn asphalt with a kerb line */
function street() {
  const R = rng(91), w = 1583, h = 605, k = w / 68; return tex(w, h, g => { g.fillStyle = '#4a565e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 370; i++) { g.fillStyle = R() < .5 ? `rgba(18,24,34,${R() * .3})` : `rgba(150,156,160,${R() * .13})`; g.fillRect(R() * w, R() * h, 10 + R() * 110, 4 + R() * 26); } g.fillStyle = 'rgba(236,226,200,.7)'; for (let i = 0; i < 17; i++) g.fillRect(i * 4 * k, 9 * k, 2 * k, .16 * k); g.strokeStyle = 'rgba(14,18,26,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) g.lineTo(x += R() * 40 - 14, y += R() * 24 - 12); g.stroke(); } });
}
