import * as THREE from 'three';
import { FighterModel } from './model';
import { LOOKS, TWIN, type Look, type Tones } from './looks';
import { POSE, type PoseName } from './poses';

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0);
export const SIZE = 1.1;
type Limb = 'hips' | 'chest' | 'head' | 'armR' | 'foreR' | 'armL' | 'foreL' | 'legR' | 'shinR' | 'footR' | 'legL' | 'shinL' | 'footL';
export type Joint = 'foreR' | 'foreL' | 'footR' | 'footL';
/** which pose limb turns each bone, how far (chest is shared out over the spine), and where the bone points when the limb hangs at rest */
const RIG: [bone: string, limb: Limb, share: number, child?: string, rest?: [number, number, number]][] = [
  ['Hips', 'hips', 1], ['Spine', 'chest', .34], ['Spine1', 'chest', .7], ['Spine2', 'chest', 1], ['Neck', 'head', .5], ['Head', 'head', 1],
  ['RightShoulder', 'chest', 1], ['RightArm', 'armR', 1, 'RightForeArm', [-.05, -1, 0]], ['RightForeArm', 'foreR', 1, 'RightHand', [0, -1, 0]], ['RightHand', 'foreR', 1],
  ['LeftShoulder', 'chest', 1], ['LeftArm', 'armL', 1, 'LeftForeArm', [.05, -1, 0]], ['LeftForeArm', 'foreL', 1, 'LeftHand', [0, -1, 0]], ['LeftHand', 'foreL', 1],
  ['RightUpLeg', 'legR', 1, 'RightLeg', [0, -1, 0]], ['RightLeg', 'shinR', 1, 'RightFoot', [0, -1, 0]], ['RightFoot', 'footR', 1], ['RightToeBase', 'footR', 1],
  ['LeftUpLeg', 'legL', 1, 'LeftLeg', [0, -1, 0]], ['LeftLeg', 'shinL', 1, 'LeftFoot', [0, -1, 0]], ['LeftFoot', 'footL', 1], ['LeftToeBase', 'footL', 1]];
/** how close to the ground each part of the body may come */
const FLOOR: [string, number][] = [['Head', .02], ['HeadTop_End', .02], ['Spine2', .14], ['Hips', .13], ['LeftHand', .05], ['RightHand', .05], ['LeftLeg', .06], ['RightLeg', .06]];
/** idle breathing per fighter: spine nod (radians), speed, side sway. Tomas sways heavy and slow, Marites is quick, Boy stands grounded, Lola settles mechanically */
const BREATH: Record<string, [number, number, number]> = { 'tomas-tagay': [.03, 1.1, .045], marites: [.014, 3.1, .02], 'boy-bakal': [.012, 1.5, .006], 'lola-volta': [.02, 1.3, .004] };
const SOLID = new Set(['Ink']);

interface Bone { b: THREE.Bone; limb: Limb; share: number; ref: THREE.Quaternion; up: Bone | null; mid: THREE.Quaternion; fixed: THREE.Quaternion; world: THREE.Quaternion }
interface Snap { q: THREE.Quaternion; p: THREE.Vector3; s: THREE.Vector3 }
interface Panel { b: THREE.Bone; out: THREE.Vector3; axis: THREE.Vector3; tilt: number; lean: number; side: number }
const ghostMat = (color: THREE.Color) => new THREE.ShaderMaterial({
  uniforms: { col: { value: color }, k: { value: 1 } }, transparent: true, depthWrite: true,
  vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 n, v;void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\nn=normalize(transformedNormal);v=normalize(-mvPosition.xyz);}`,
  fragmentShader: 'uniform vec3 col;uniform float k;varying vec3 n, v;void main(){float r=pow(1.-abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(col*(.35+1.5*r),(.26+.6*r)*k);}',
});

/** A fighter on stage. The choreography sets x, y, a pose and spins; this turns them into bones on the real model, or plays the model's own clip over the top. */
export class Fighter {
  readonly root = new THREE.Group(); private body = new THREE.Group(); readonly who: string; private inner: THREE.Group;
  x = 0; y = 0; z = 0; /** 1 looks right, -1 left */ face = 1; turnA = 0; spin = 0; whirl = 0; k = 16; flash = 0; squash = 0; idle = 0; white = 0; jit = 0; pose: PoseName = 'idle';
  private cur = POSE.idle.slice(); private goal = POSE.idle; private vx = 0; private vy = 0; private lx = 0; private ly = 0; private t = Math.random() * 9;
  private rig: Bone[] = []; private all: THREE.Bone[]; private base: Snap[] = []; private clipAt: Snap[] = []; private D = {} as Record<Limb, THREE.Quaternion>; private skirt: Panel[] = []; private hipH = 1; private feet: [THREE.Bone, number][] = []; private low: [THREE.Bone, number][] = [];
  private w = 0; private act: { left: number; hold: boolean; stop: number } | null = null; private resting = false; private readonly turnIn = new Q().setFromAxisAngle(Y, Math.PI / 2); private readonly turnOut = this.turnIn.clone().invert(); private ghosts?: THREE.ShaderMaterial; private tmp = new V(); private e = new THREE.Euler(); private q = new Q(); private q2 = new Q();

  static async load(id: string, { ghost = false, twin = false } = {}) { return new Fighter(await FighterModel.load(id), ghost, twin); }
  readonly look: Look; readonly tones: Tones;
  private constructor(readonly model: FighterModel, readonly ghost: boolean, twin: boolean) {
    this.who = model.id; this.look = LOOKS[model.id]; this.tones = twin ? TWIN : this.look?.tones ?? TWIN; model.tint(twin); const m = model.root; this.body.rotation.order = 'YXZ'; const inner = this.inner = new THREE.Group(); inner.rotation.y = Math.PI / 2; inner.add(m); this.body.add(inner); this.root.add(this.body); this.root.scale.setScalar(SIZE);
    this.all = [...model.bones.values()]; for (const l of ['hips', 'chest', 'head', 'armR', 'foreR', 'armL', 'foreL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'] as Limb[]) this.D[l] = new Q();
    this.study();
    if (ghost) { this.ghosts = ghostMat(this.tones[0].clone().multiplyScalar(.55)); for (const q of model.meshes) { q.castShadow = q.receiveShadow = false; q.renderOrder = 11; if (SOLID.has((q.material as THREE.Material).name) || q.name.startsWith('Ink') || (q.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) q.visible = false; else q.material = this.ghosts; } }
    else model.front(10);
  }
  /** Learns the body: how each bone sits when arms and legs hang straight down, and what the hands and loose parts do in the idle clip. */
  private study() {
    const { model } = this, B = (n: string) => model.bones.get(n), wp = (b: THREE.Object3D) => new V().setFromMatrixPosition(b.matrixWorld), root = new THREE.Group(), home = model.root.parent; root.add(model.root); const wq = (b: THREE.Object3D) => { const p = new V(), q = new Q(), s = new V(); b.matrixWorld.decompose(p, q, s); return q; };
    model.restPose(); root.updateMatrixWorld(true); this.hipH = wp(B('Hips')!).y; for (const n of ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) { const b = B(n); if (b) this.feet.push([b, wp(b).y]); } for (const [n, r] of FLOOR) { const b = B(n); if (b) this.low.push([b, r]); }
    // hands and props as they are held in the idle clip
    if (model.clips.has('Idle')) { model.play('Idle', { fade: 0, loop: true }); model.update(0); } this.base = this.all.map(snap); this.clipAt = this.all.map(snap); model.restPose();
    const driven = new Set(RIG.map(r => r[0]));
    for (const [n, , , child, rest] of RIG) { const b = B(n), c = child && B(child); if (!b || !c || !rest) continue; root.updateMatrixWorld(true); const now = wp(c).sub(wp(b)).normalize(), to = new V(...rest).normalize(), w = wq(b), p = wq(b.parent!); b.quaternion.copy(p.invert().multiply(new Q().setFromUnitVectors(now, to).multiply(w))); }
    root.updateMatrixWorld(true); const made = new Map<THREE.Object3D, Bone>();
    for (const [n, limb, share] of RIG) {
      const b = B(n); if (!b) continue; let up: Bone | null = null; const mid = new Q(); for (let p: THREE.Object3D | null = b.parent; p; p = p.parent) { const o = made.get(p); if (o) { up = o; break; } mid.premultiply(p.quaternion); if (p === root) break; }
      const r: Bone = { b, limb, share, ref: wq(b), up, mid, fixed: b.quaternion.clone(), world: new Q() }; made.set(b, r); this.rig.push(r);
    }
    // what isn't driven rests as in the idle clip; what is driven keeps its place in the skeleton
    this.all.forEach((b, i) => { const n = b.name.replace(/^mixamorig:?/, ''); if (driven.has(n)) { this.base[i].p.copy(b.position); this.base[i].q.copy(b.quaternion); } });
    // skirt panels hang in a ring from the hips
    const hip = wp(B('Hips')!), hq = wq(B('Hips')!).invert(); for (const [n, b] of model.bones) { const k = /^Skirt(\d+)_0$/.exec(n), c = k && B(`Skirt${k[1]}_1`); if (!c) continue; const at = wp(b), dir = wp(c).sub(at).normalize(), out = at.clone().sub(hip).setY(0).normalize(); this.skirt.push({ b, out, axis: new V(-out.z, 0, out.x).applyQuaternion(hq).normalize(), tilt: Math.atan2(dir.dot(out), -dir.y), lean: 0, side: -out.x }); }
    model.restPose(); home?.add(model.root); model.root.position.set(0, -this.hipH, 0);
  }
  set(n: PoseName, k = 30) { this.goal = POSE[n]; const new_ = n !== this.pose; this.pose = n; this.k = k; if (this.look?.ride && new_ && !this.act) this.perch(n); }
  snap(n: PoseName) { this.set(n); this.cur = this.goal.slice(); this.w = 0; this.act = null; if (this.look?.ride) this.perch(n, 0); }
  place(x: number, y: number, z = 0) { this.x = this.lx = x; this.y = this.ly = y; this.z = z; this.spin = this.whirl = 0; this.jit = 0; this.flash = 0; }
  /** Plays one of the model's own clips over the poses, timed so the part at `hit` (0 to 1) arrives after `lead` seconds. False if this fighter has no such clip. */
  own(name: string, { lead = .1, hit = .5, follow = .1, from = 0, hold = false, /** stop the clip where the blow lands */ stop = false } = {}) {
    const c = this.model.clips.get(name); if (!c) return false; const start = c.duration * from, rate = c.duration * (hit - from) / Math.max(.02, lead); this.model.play(name, { fade: this.resting || !this.act ? .08 : .05, at: start, rate }); this.resting = false; this.act = { left: lead + follow, hold, stop: stop ? lead : 0 }; return true;
  }
  /** lets go of the clip; the pose underneath takes over */
  free() { if (this.act && this.look?.ride) this.perch(this.pose); this.act = null; }
  /** the clip for a move, in the body the fighter has right now */
  clip(id: string) { return (this.mecha && this.look.mecha?.clips[id]) || this.look.clips[id]; }
  /** Lola's e-bike turned robot */
  get mecha() { return this.robot; } set mecha(on: boolean) { if (on === this.robot || !this.look.mecha) return; this.robot = on; this.perch(this.pose); }
  private robot = false; private settle = 0; private calm = 0;
  /** A fighter who never leaves the saddle takes every pose from the model's own clips: it runs into the right moment of one and holds it. */
  private perch(n: PoseName, fade = .07) {
    const L = this.look, [clip, at] = (this.robot ? L.mecha!.poses[n] ?? L.mecha!.poses.idle : L.ride![n] ?? L.ride!.idle)!, len = this.model.clips.get(clip)?.duration ?? 1; if (at === 0) { this.model.play(clip, { fade: fade && .14, loop: true, at: this.t % len }); this.settle = 0; } else { this.model.play(clip, { fade, at: len * Math.max(0, at - .16), rate: len * .16 / .11 }); this.settle = .11; }
  }
  private rest(on: boolean) { if (this.look?.ride) return; if (on && !this.resting) { this.model.play('Idle', { fade: .14, loop: true, at: this.t % 1 }); this.resting = true; } }
  tip(n: Joint, out = new V()) {
    const hand = n[1] === 'o' && n[2] === 'r', b = this.model.bones.get(`${n.endsWith('R') ? 'Right' : 'Left'}${hand ? 'Hand' : 'ToeBase'}`)!, p = this.model.bones.get(`${n.endsWith('R') ? 'Right' : 'Left'}${hand ? 'ForeArm' : 'Foot'}`)!;
    out.setFromMatrixPosition(b.matrixWorld); if (hand) { this.tmp.setFromMatrixPosition(p.matrixWorld); out.add(this.tmp.subVectors(out, this.tmp).normalize().multiplyScalar(n === 'foreR' ? this.look.reach ?? .16 : .16)); } return out;
  }
  mid(out = new V()) { return out.set(this.x, this.body.position.y * SIZE, this.z); }

  update(dt: number) {
    const c = this.cur, g = this.goal, e = 1 - Math.exp(-dt * this.k); this.t += dt; for (let i = 0; i < c.length; i++) c[i] += (g[i] - c[i]) * e;
    if (dt > 0) { const f = Math.min(1, dt * 18); this.vx += ((this.x - this.lx) / dt - this.vx) * f; this.vy += ((this.y - this.ly) / dt - this.vy) * f; this.lx = this.x; this.ly = this.y; }
    this.turnA += ((this.face > 0 ? 0 : Math.PI) - this.turnA) * (1 - Math.exp(-dt * 26));
    // the clip underneath
    if (this.act?.stop && (this.act.stop -= dt) <= 0) { this.act.stop = 0; this.model.halt(); }
    if (this.act && !this.act.hold && (this.act.left -= dt) <= 0) this.free(); if (this.settle > 0 && !this.act && (this.settle -= dt) <= 0) this.model.halt(); if (this.idle && !this.act) this.rest(true); else if (!this.idle && !this.act) this.resting = false;
    const ride = !!this.look?.ride, want = ride || this.act || this.idle ? 1 : 0; this.w += (want - this.w) * (1 - Math.exp(-dt * (this.act ? 60 : this.idle ? 14 : 45))); if (ride || Math.abs(want - this.w) < .004) this.w = want; const w = this.w, lay = ride ? .32 : 1 - w;
    this.body.rotation.set(c[17] * lay, this.turnA - c[16] * this.face * lay + this.whirl, (this.pose === 'down' ? 0 : c[0]) * lay + this.spin);
    if (w < 1) this.bend(c, dt);
    if (w > 0) {
      const a = this.all; if (w < 1) for (let i = 0; i < a.length; i++) { const o = this.mix[i], b = a[i]; o.q.copy(b.quaternion); o.p.copy(b.position); o.s.copy(b.scale); }
      for (let i = 0; i < a.length; i++) { const o = this.clipAt[i], b = a[i]; b.quaternion.copy(o.q); b.position.copy(o.p); b.scale.copy(o.s); }   // the mixer only writes what changed since its own last frame
      this.model.update(dt); for (let i = 0; i < a.length; i++) { const o = this.clipAt[i], b = a[i]; o.q.copy(b.quaternion); o.p.copy(b.position); o.s.copy(b.scale); if (w < 1) { const p = this.mix[i]; b.quaternion.copy(p.q).slerp(o.q, w); b.position.copy(p.p).lerp(o.p, w); b.scale.copy(p.s).lerp(o.s, w); } }
    }
    // breathing and weight: a small turn of the spine on top of the idle clip, eased in and out so nothing snaps; feet stay put
    const calm = !this.act && this.idle && (!ride || this.pose === 'idle') ? 1 : 0; this.calm += (calm - this.calm) * (1 - Math.exp(-dt * 5));
    if (this.calm > .01) { const [amp, sp, sway] = BREATH[this.who] ?? [.012, 1.6, .01], ph = this.t * sp, k = this.calm, up = this.model.bones.get('Spine1'), hd = this.model.bones.get('Neck');
      const br = this.who === 'lola-volta' ? Math.min(1, (ph % 6.28) / 1.2) * Math.exp(-((ph % 6.28) / 1.2) * .5) * 2 : Math.sin(ph);   // Lola settles in steps, like a machine
      if (up) up.quaternion.multiply(this.q.setFromEuler(this.e.set(br * amp * k, 0, Math.sin(ph * .5 + 1) * sway * k, 'XYZ'))); if (hd) hd.quaternion.multiply(this.q.setFromEuler(this.e.set(-br * amp * .5 * k, 0, -Math.sin(ph * .5 + 1) * sway * .6 * k, 'XYZ'))); }
    const sq = this.squash; this.body.scale.set(1 + sq * .5, 1 - sq * .6, 1 + sq * .5); this.squash *= Math.exp(-dt * 11);
    this.body.position.y = 0; this.root.position.set(this.x + (this.jit ? Math.sin(this.t * 190) * this.jit : 0), 0, this.z); this.root.updateMatrixWorld(true);
    if (ride) { this.body.position.y = this.y / SIZE + this.hipH; this.root.updateMatrixWorld(true); this.model.white.value = Math.min(1, this.white * .95 + this.flash * .6); return; }
    // stand on whatever part of the body is lowest
    let low = 1e9; const s = SIZE; for (const [b, r] of this.feet) low = Math.min(low, b.matrixWorld.elements[13] - r * s); for (const [b, r] of this.low) low = Math.min(low, b.matrixWorld.elements[13] - r * s);
    this.body.position.y = (this.y - low) / s; this.root.updateMatrixWorld(true);
    this.model.white.value = Math.min(1, this.white * .95 + this.flash * .6);
  }
  private mix: Snap[] = Array.from({ length: 200 }, () => ({ q: new Q(), p: new V(), s: new V() }));
  /** pose numbers to bones */
  private bend(c: number[], dt: number) {
    const D = this.D, e = this.e, set = (l: Limb, x: number, y: number, z: number, up?: Limb) => { D[l].setFromEuler(e.set(x, y, z, 'ZXY')); if (up) D[l].premultiply(D[up]); };
    set('hips', 0, 0, 0); set('chest', 0, c[2], c[1]); set('head', 0, -c[2] * .75, c[3], 'chest'); set('armR', -c[5], 0, c[4], 'chest'); set('foreR', 0, 0, c[6], 'armR'); set('armL', c[8], 0, c[7], 'chest'); set('foreL', 0, 0, c[9], 'armL');
    set('legR', -c[11], 0, c[10], 'hips'); set('shinR', 0, 0, -c[12], 'legR'); set('legL', c[14], 0, c[13], 'hips'); set('shinL', 0, 0, -c[15], 'legL');
    const fl = Math.max(0, 1 - this.y * 3); for (const s of ['R', 'L'] as const) { const o = s === 'R' ? 10 : 13, tot = c[0] + this.spin + c[o] - c[o + 2]; set(`foot${s}`, 0, 0, fl * Math.max(-.9, Math.min(.9, -tot)) + (1 - fl) * -.55, `shin${s}`); }
    const a = this.all; for (let i = 0; i < a.length; i++) { const o = this.base[i]; a[i].quaternion.copy(o.q); a[i].position.copy(o.p); a[i].scale.copy(o.s); }
    for (const r of this.rig) {
      const q = this.q.copy(D[r.limb]); if (r.share < 1) { if (r.limb === 'head') q.copy(D.chest).slerp(D.head, r.share); else q.set(0, 0, 0, 1).slerp(D[r.limb], r.share); }
      r.world.copy(this.turnOut).multiply(q).multiply(this.turnIn).multiply(r.ref); const p = this.q2; if (r.up) p.copy(r.up.world).multiply(r.mid); else p.copy(r.mid); r.b.quaternion.copy(p.invert().multiply(r.world));
    }
    this.model.fixHelpers(this.w);
    // a thigh that swings out carries the skirt with it, and speed blows it back
    if (this.skirt.length) {
      const k = 1 - Math.exp(-dt * 18), L = this.tmp, lag = Math.max(-.5, Math.min(.5, this.vx * this.face * -.05)), puff = Math.max(0, Math.min(.5, -this.vy * .07));
      for (const p of this.skirt) {
        let need = 0; for (const s of ['R', 'L'] as const) { L.set(0, -1, 0).applyQuaternion(this.q.copy(this.turnOut).multiply(D[`leg${s}`]).multiply(this.turnIn)); const near = Math.max(0, Math.min(1, .62 + p.side * (s === 'R' ? 1 : -1) * .9)); need = Math.max(need, Math.atan2(L.dot(p.out), Math.max(.05, -L.y)) * near); }
        const go = Math.max(0, Math.min(1.7, need) - p.tilt * .35) + lag * p.out.z + puff; p.lean += (go - p.lean) * k; p.b.quaternion.premultiply(this.q.setFromAxisAngle(p.axis, p.lean));
      }
    }
  }
  /** a preview ghost that is not the planner's: no animation callback may make it visible */
  banned = false;
  show(v: boolean) { this.root.visible = v && !this.banned; }
  dispose() { this.ghosts?.dispose(); this.model.dispose(); this.root.removeFromParent(); }
}
const snap = (b: THREE.Bone): Snap => ({ q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone() });
