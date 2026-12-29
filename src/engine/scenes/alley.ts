import * as THREE from 'three';
import type { Engine, Stage } from '../engine';
import { loadModel } from '../assets';
import { GLOW, WetGround } from '../ground';
import { rng, tex } from '../paint';
import { face, fontsReady } from '../sheets';
import { Spring, Spring3 } from '../spring';
import { nightSky } from './barangay';
import { dress, keyLight, lamp } from './set';
import { glowMat } from './traffic';

export type AlleySign = 'sign_bot' | 'sign_pvp' | 'sign_training' | 'lv_easy' | 'lv_normal' | 'lv_hard' | 'tr_tutorial' | 'tr_free';
export const ALLEY_SIGNS: AlleySign[] = ['sign_bot', 'sign_pvp', 'sign_training', 'lv_easy', 'lv_normal', 'lv_hard', 'tr_tutorial', 'tr_free'];
const ALL = ALLEY_SIGNS, LEVELS = ALL.slice(3, 6), DRILLS = ALL.slice(6), clamp = THREE.MathUtils.clamp;
/** TRAINING and its two plates are built here rather than in the model: [centre x, centre y, z, width, height, letter size] */
const MADE: Partial<Record<AlleySign, [number, number, number, number, number, number]>> = { sign_training: [0, 3.66, .02, 2.2, .62, .6], tr_tutorial: [0, 3.0, .38, 1.5, .31, .3], tr_free: [0, 2.52, .38, 1.9, .31, .27] };
/** a green plate with white letters in a grey pipe frame, like the two in the model */
function madeSign(text: string, [x, y, z, w, h, size]: [number, number, number, number, number, number], own: { dispose(): void }[]) {
  const px = 512, r = .04, W = w + 2 * r, H = h + 2 * r, c = document.createElement('canvas'); c.width = px; c.height = Math.max(32, Math.round(px * H / W)); const g = c.getContext('2d')!, k = px / W, bd = r * k;
  g.fillStyle = '#b9c0c0'; g.fillRect(0, 0, c.width, c.height); const p = g.createLinearGradient(0, bd, 0, c.height - bd); p.addColorStop(0, '#12ad76'); p.addColorStop(1, '#0c7c55'); g.fillStyle = p; g.fillRect(bd, bd, c.width - 2 * bd, c.height - 2 * bd);
  g.fillStyle = 'rgba(138,74,44,.55)'; for (const [a, b] of [[0, 0], [1, 1], [1, 0]]) g.fillRect(a ? c.width - bd * 2.2 : 0, b ? c.height - bd * 1.6 : 0, bd * 2.2, bd * 1.6);
  g.fillStyle = '#f4f3ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = size * k * 1.5; do g.font = `${fs}px ${face()}, 'Arial Narrow', sans-serif`; while (g.measureText(text).width > (w - .16) * k && (fs -= 2) > 10); g.fillText(text, c.width / 2, c.height / 2 + fs * .04);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const geo = new THREE.PlaneGeometry(W, H), mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); own.push(geo, mat, map);
  const rod = new THREE.CylinderGeometry(.016, .016, 1, 8), rm = new THREE.MeshStandardMaterial({ color: '#b9c0c0', roughness: .55, metalness: .5 }); own.push(rod, rm); return { mesh, mat, rod, rm };
}
interface Plate { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; pivot: THREE.Group; box: THREE.Box3; lit: number }

/** The eskinita between the crossing and the barangay. Two green street signs, VS BOT and PVP, are the menu; VS BOT drops three smaller plates for how hard. */
export class Alley implements Stage {
  readonly scene = new THREE.Scene(); private own: { dispose(): void }[] = []; private ground: WetGround; private plates = {} as Record<AlleySign, Plate>; hover: AlleySign | null = null; private dropT = new Spring(0); private trOpen = false; private glowC = lamp('#c4f0e4', 9, 7, [0, 3.4, 1.4]);
  private pos = new Spring3(); private look = new Spring3(); private goal = new THREE.Vector3(); private goalLook = new THREE.Vector3(); private from = new THREE.Vector3(); private fromLook = new THREE.Vector3(); private drop = new Spring(0); private open = false;  private flyT = -1; private end?: () => void; private pick: AlleySign | null = null; private pointer = new THREE.Vector2(); private lean = new THREE.Vector2(); private v = new THREE.Vector3(); private glowL = lamp('#c4f0e4', 9, 7, [-1.4, 2.5, 1.1]); private glowR = lamp('#ffd9a8', 9, 7, [1.4, 2.5, 1.1]); private dead = false;
  /** set to false while the barangay is still loading: the camera then strolls on down the alley instead of leaving it */
  nextReady = false;

  static async load(e: Engine) { const [g] = await Promise.all([loadModel('/models/scenes/alley.glb'), fontsReady()]); const a = new Alley(e, g.scene); await e.warm(a.scene); return a; }
  private constructor(private e: Engine, src: THREE.Group) {
    const s = this.scene; s.background = new THREE.Color('#0c1d26'); s.fog = new THREE.FogExp2('#17363f', .022); const sky = nightSky('#0a1c26', '#164049', '#3d7272'), root = dress(src, this.own, { glow: 1.3 }); this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky, root);
    { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 5.32, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a4adad', roughness: .5, metalness: .5 })); pipe.position.set(0, 3.25, 0); this.own.push(pipe.geometry, pipe.material as THREE.Material); s.add(pipe); }
    for (const id of ALL) {
      const made = MADE[id], m = made && madeSign(id === 'sign_training' ? 'TRAINING' : id === 'tr_tutorial' ? 'TUTORIAL' : 'FREE PRACTICE', made, this.own), mesh = m ? m.mesh : root.getObjectByName(id) as THREE.Mesh, mat = m ? m.mat : glowMat(1); if (m) { const L = id === 'sign_training' ? .1 : .16, ys = id === 'sign_training' ? -.34 : .24; for (const sx of [-.7, .7]) { const r = new THREE.Mesh(m.rod, m.rm); r.scale.y = L; r.position.set(sx, ys, -.01); mesh.add(r); } } else mesh.material = mat; mesh.castShadow = mesh.receiveShadow = false; mesh.layers.enable(GLOW); this.own.push(mat); mesh.updateMatrix(); mesh.geometry.computeBoundingBox(); const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix), pivot = new THREE.Group(); pivot.position.set((box.min.x + box.max.x) / 2, box.max.y, 0); /* the compressed file keeps an offset on the node, so this adds to it */ mesh.position.sub(pivot.position); pivot.add(mesh); s.add(pivot); if (m) { mesh.updateMatrix(); } this.plates[id] = { mesh, mat, pivot, box, lit: 0 };
    }
    this.ground = new WetGround(new THREE.PlaneGeometry(14, 60).rotateX(-Math.PI / 2).translate(0, 0, 4), slabs(), 1); s.add(this.ground.mesh);
    s.add(new THREE.HemisphereLight('#4f93a4', '#1c1a22', .95), keyLight('#74bccf', 1.3, [5, 18, 11], 14), this.glowL, this.glowR, this.glowC, lamp('#ffb45e', 17, 9, [-1.9, 3.5, 14]), lamp('#ffb45e', 17, 9, [1.9, 3.5, 7.5]), lamp('#ffa050', 14, 9, [-1.9, 3.5, -5]), lamp('#ff7a30', 60, 15, [0, 2.4, -16]));
    addEventListener('pointermove', this.onMove, { passive: true });
  }
  private onMove = (e: PointerEvent) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };
  /** call when this becomes the screen. `arrive` comes in at the speed the dive left off */
  enter(arrive: boolean) { this.e.post.reset(.1, 150, 40, this.e.cam); this.flyT = -1; this.end = undefined; this.pick = this.hover = null; this.open = this.trOpen = false; this.drop.set(0); this.dropT.set(0); this.rest(); if (arrive && !this.e.settings.reducedMotion) { this.goal.set(.2, 1.8, 25); this.goalLook.set(0, 1.9, 5); } this.pos.set(this.goal); this.look.set(this.goalLook); if (arrive && !this.e.settings.reducedMotion) { this.pos.push(0, 0, -17); this.look.push(0, 0, -6); } }
  /** drops the difficulty plates under VS BOT, or lifts them away */
  levels(on: boolean) { this.open = on; if (on) this.trOpen = false; }
  /** drops TUTORIAL and FREE PRACTICE under TRAINING, or lifts them away */
  drills(on: boolean) { this.trOpen = on; if (on) this.open = false; }
  get flying() { return this.flyT >= 0; }
  /** past the signs and on towards the light */
  fly(pick: AlleySign, done: () => void) { if (this.flying) return; this.pick = pick; this.hover = null; this.flyT = this.e.settings.reducedMotion ? 9 : 0; this.end = done; this.from.copy(this.pos.at); this.fromLook.copy(this.look.at); }
  /** a sign's rectangle in CSS pixels, or null while it can't be pressed */
  rect(id: AlleySign, w: number, h: number) {
    if ((LEVELS.includes(id) && this.drop.x < .6) || (DRILLS.includes(id) && this.dropT.x < .6)) return null; const { box } = this.plates[id], c = this.e.cam, v = this.v; let a = 1e9, b = 1e9, d = -1e9, f = -1e9; for (let i = 0; i < 4; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, box.max.z).project(c); if (v.z > 1) return null; const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); f = Math.max(f, y); } return { x: a, y: b, w: d - a, h: f - b };
  }
  private rest() {
    const c = this.e.cam, tall = c.aspect < 1.1; c.fov = clamp(46 * (1 + (1.6 / c.aspect - 1) * .22), 44, 66); const t = Math.tan(c.fov / 114.6), z = Math.max(4.9, 2.95 / (t * c.aspect)); this.goal.set(0, 1.62, z); this.goalLook.set(0, tall ? 2.2 : 2.4, 0);
    if (this.trOpen) { this.goal.set(0, tall ? 2.1 : 2.0, tall ? Math.max(4.2, 1.9 / (t * c.aspect)) : 4.6); this.goalLook.set(0, tall ? 2.8 : 2.75, 0); }
    if (this.open) { const q = tall ? Math.max(3.4, 1.5 / (t * c.aspect)) : 4.9; this.goal.set(tall ? -1.37 : -.75, 1.6, q); this.goalLook.set(tall ? -1.37 : -.8, tall ? 1.8 : 1.98, 0); }
  }
  update(dt: number, t: number) {
    const { e } = this, cam = e.cam, set = e.settings, still = set.reducedMotion, m = still ? 0 : 1, u = e.post.u; this.rest(); this.lean.x += ((still ? 0 : this.pointer.x) - this.lean.x) * Math.min(1, dt * 2.4); this.lean.y += ((still ? 0 : this.pointer.y) - this.lean.y) * Math.min(1, dt * 2.4);
    const d = this.drop.to(this.open ? 1 : 0, still ? .01 : .8, dt), dT = this.dropT.to(this.trOpen ? 1 : 0, still ? .01 : .8, dt), shut = this.open || this.trOpen;
    for (const id of ALL) {
      const p = this.plates[id], on = this.hover === id || (this.pick === id && (still || Math.sin(t * 38) > -.3)) || (id === 'sign_bot' && this.open) || (id === 'sign_training' && this.trOpen); p.lit += ((on ? 1 : 0) - p.lit) * Math.min(1, dt * 12); const dim = (this.open && (id === 'sign_pvp' || id === 'sign_training')) || (this.trOpen && (id === 'sign_pvp' || id === 'sign_bot')) ? .4 : this.pick && this.pick !== id && !(this.open && id === 'sign_bot') && !(this.trOpen && id === 'sign_training') ? .5 : 1; p.mat.color.setScalar((.82 + p.lit * .62) * dim);
      const k = LEVELS.includes(id) ? LEVELS.indexOf(id) : DRILLS.indexOf(id), dd = LEVELS.includes(id) ? d : dT; if (k < 0) { p.pivot.rotation.z = Math.sin(t * .9 + p.box.min.x) * .008 * m; p.pivot.scale.setScalar(1 + p.lit * .035); continue; }
      const q = clamp(dd * 1.5 - k * .22, 0, 1); p.pivot.visible = q > .01; p.pivot.rotation.x = -(1 - q) * 1.9 + Math.sin(t * 1.3 + k) * .02 * q * m; p.pivot.scale.setScalar(.6 + .4 * q + p.lit * .05);
    }
    const f = still ? 1 : Math.sin(t * 19) * Math.sin(t * 2.7) > .95 ? .6 : 1; this.glowL.intensity = (9 + 9 * this.plates.sign_bot.lit) * f; this.glowR.intensity = (9 + 9 * this.plates.sign_pvp.lit) * (shut ? .4 : 1); this.glowC.intensity = (6 + 12 * this.plates.sign_training.lit) * (this.open ? .4 : 1);
    if (this.flyT < 0) {
      this.goal.x += (Math.sin(t * .3) * .08 + this.lean.x * .22) * m; this.goal.y += (Math.sin(t * .41) * .035 - this.lean.y * .1) * m; const T = still ? .01 : shut || this.drop.x > .02 || this.dropT.x > .02 ? 1.2 : 2.3; this.pos.to(this.goal, T, dt); this.look.to(this.goalLook, T, dt); u.zoom.value = set.screenFx ? clamp(-this.pos.speed.z * .0035, 0, .06) : 0;
    } else {
      this.flyT += dt; const L = 1.75; if (!this.nextReady && this.flyT > L * .82) this.flyT -= dt * .93; const p = clamp(this.flyT / L, 0, 1), k = p < .5 ? p * p * 4 / 3 : (p - .25) * 4 / 3, s = Math.min(1, p * 2.4), b = s * s * (3 - 2 * s);
      this.goal.set(.12, 1.72, -13); this.goal.lerpVectors(this.from, this.goal, k); this.goal.x = this.from.x + (.12 - this.from.x) * b; this.pos.at.copy(this.goal); this.goalLook.set(.05, 1.85, this.goal.z - 6); this.look.at.lerpVectors(this.fromLook, this.goalLook, b); u.zoom.value = set.screenFx && !still ? Math.min(1, k * 1.5) * .055 : 0; if (p >= 1 && this.nextReady && this.end) { const x = this.end; this.end = undefined; x(); }
    }
    cam.position.copy(this.pos.at); cam.lookAt(this.look.at); cam.updateProjectionMatrix(); this.ground.on = set.quality !== 'low'; this.ground.reflect(e.gl, this.scene, cam);
  }
  dispose() { if (this.dead) return; this.dead = true; removeEventListener('pointermove', this.onMove); this.ground.dispose(); this.own.forEach(o => o.dispose()); }
}
/** cracked concrete with a drain down the middle */
function slabs() {
  const R = rng(63), w = 512, h = 2194, k = w / 14; return tex(w, h, g => { g.fillStyle = '#5c625f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = R() < .5 ? `rgba(22,28,34,${R() * .3})` : `rgba(160,160,145,${R() * .16})`; g.fillRect(R() * w, R() * h, 10 + R() * 90, 6 + R() * 50); } g.fillStyle = 'rgba(18,22,26,.6)'; for (let y = 0; y < 60; y += 2.4) g.fillRect(0, y * k, w, 1.6); g.fillRect(6.72 * k, 0, .56 * k, h); g.fillStyle = 'rgba(120,128,126,.7)'; for (let y = 0; y < 60; y += .3) g.fillRect(6.76 * k, y * k, .48 * k, .12 * k); });
}
