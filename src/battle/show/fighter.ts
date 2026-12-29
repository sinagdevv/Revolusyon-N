import * as THREE from 'three';
import { FighterModel } from './model';
import { pull, stand, Swing, Weight, type Pull } from './flow';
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
const BREATH: Record<string, [number, number, number]> = { 'tomas-tagay': [.03, 1.1, .045], marites: [.014, 3.1, .02], 'boy-bakal': [.012, 1.5, .006], 'lola-volta': [.02, 1.3, .004], 'mayor-bulsa': [.01, 1.2, .008], 'suga-roll': [.016, 2.6, .028], promptita: [.014, 1.7, .03], hoardencia: [.018, 2.8, .012] };
const SOLID = new Set(['Ink']);
/** How long each part of the body takes to follow, and how firmly it stops. The hips lead, the chest and the head come after, the hands arrive last and swing a little past. */
const WEIGHTS: [on: RegExp, time: number, damping: number][] = [[/^Hips/, .035, 1], [/^Spine/, .045, 1], [/^(Neck|Head)/, .075, .82], [/Shoulder/, .045, 1], [/(Right|Left)Arm/, .045, .95], [/ForeArm/, .055, .85], [/Hand/, .07, .8], [/UpLeg/, .045, 1], [/Leg/, .05, 1], [/Foot|Toe/, .055, 1], [/./, .06, .9]];
/** the same for the numbers of a pose: a share of the time it is given */
const SHARE = [.85, .9, .85, 1.15, 1, 1, 1.12, 1, 1, 1.12, .92, .95, 1, .92, .95, 1, .9, .9];
/** poses that stand on both feet */
const STANDS = new Set<PoseName>(['idle', 'idle2', 'low', 'wind', 'jabR', 'jabL', 'elbow', 'upper', 'smash', 'cut', 'sheath', 'throw', 'wave', 'grab', 'call', 'guardlo', 'guard', 'parry', 'hurt', 'hurt2', 'land', 'slide', 'dizzy', 'win', 'lean', 'spin']);
const smooth = (p: number) => { const q = Math.max(0, Math.min(1, p)); return q * q * (3 - 2 * q); };
interface Foot { hip: THREE.Bone; knee: THREE.Bone; foot: THREE.Bone; rest: number; on: boolean; x: number; z: number; ox: number; oz: number; step: number; from: [number, number]; high: number; press: Weight }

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
  private cur = POSE.idle.slice(); private speed: number[] = POSE.idle.map(() => 0); private c = POSE.idle.slice(); private goal = POSE.idle; private time = .16; private vx = 0; private vy = 0; private lx = 0; private ly = 0; private t = Math.random() * 9;
  private rig: Bone[] = []; private all: THREE.Bone[]; private base: Snap[] = []; private clipAt: Snap[] = []; private D = {} as Record<Limb, THREE.Quaternion>; private skirt: Panel[] = []; private hipH = 1; private feet: [THREE.Bone, number][] = []; private low: [THREE.Bone, number][] = [];
  private w = 0; private blend = new Weight(); private act: { left: number; hold: boolean; stop: number; t: number; lead: number; rate: number } | null = null;
  /* weight: every joint follows what it is told with its own delay. `soft` is how much a sudden change of clip is being eased, over `softFor` seconds */
  private swings: Swing[] = []; private kind: number[] = []; private pulls: Pull[] = WEIGHTS.map(() => ({ xx: 1, xv: 0, vx: 0, vv: 1 })); private hipAt = [new Weight(), new Weight(), new Weight()]; private hipI = -1; private gone: number[] = []; private jump = true; private soft = 0; private softFor = .16;
  private sx = new Weight(); private sy = new Weight(); private sz = new Weight(); private sTurn = new Weight(); private sSpin = new Weight(); private sWhirl = new Weight(); private sLift = new Weight(); private slow = new Weight(); private fast = new Weight(); private wasSpin = 0; private wasWhirl = 0; private run = 0; private runs = new Weight(); private legs: Foot[] = []; private to = new V(); private side = new V(); private resting = false; private readonly turnIn = new Q().setFromAxisAngle(Y, Math.PI / 2); private readonly turnOut = this.turnIn.clone().invert(); private ghosts?: THREE.ShaderMaterial; private tmp = new V(); private e = new THREE.Euler(); private q = new Q(); private q2 = new Q();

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
    this.all.forEach((b, i) => { const n = b.name.replace(/^mixamorig:?/, ''); this.swings.push(new Swing()); this.kind.push(WEIGHTS.findIndex(([on]) => on.test(n))); this.gone.push(1); if (n === 'Hips') this.hipI = i; if (driven.has(n)) { this.base[i].p.copy(b.position); this.base[i].q.copy(b.quaternion); } });
    for (const s of ['Right', 'Left']) { const hip = B(`${s}UpLeg`), knee = B(`${s}Leg`), foot = B(`${s}Foot`); if (hip && knee && foot) this.legs.push({ hip, knee, foot, rest: this.feet.find(([b]) => b === foot)![1], on: false, x: 0, z: 0, ox: 0, oz: 0, step: 1, from: [0, 0], high: 0, press: new Weight() }); }
    // skirt panels hang in a ring from the hips
    const hip = wp(B('Hips')!), hq = wq(B('Hips')!).invert(); for (const [n, b] of model.bones) { const k = /^Skirt(\d+)_0$/.exec(n), c = k && B(`Skirt${k[1]}_1`); if (!c) continue; const at = wp(b), dir = wp(c).sub(at).normalize(), out = at.clone().sub(hip).setY(0).normalize(); this.skirt.push({ b, out, axis: new V(-out.z, 0, out.x).applyQuaternion(hq).normalize(), tilt: Math.atan2(dir.dot(out), -dir.y), lean: 0, side: -out.x }); }
    model.restPose(); home?.add(model.root); model.root.position.set(0, -this.hipH, 0);
  }
  /** `time`: seconds until the pose is reached, worked out from k when it isn't given */
  set(n: PoseName, k = 30, time?: number) { this.goal = POSE[n]; const new_ = n !== this.pose; this.pose = n; this.k = k; this.time = time ?? Math.max(.15, 3.1 / k); if (this.look?.ride && new_ && !this.act) this.perch(n); }
  snap(n: PoseName) { this.set(n); this.cur = this.goal.slice(); this.speed.fill(0); this.w = this.blend.set(0); this.jump = true; this.act = null; if (this.look?.ride) this.perch(n, 0); }
  place(x: number, y: number, z = 0) { this.x = this.lx = x; this.y = this.ly = y; this.z = z; this.spin = this.whirl = 0; this.jit = 0; this.flash = 0; }
  /** Plays one of the model's own clips over the poses, timed so the part at `hit` (0 to 1) arrives after `lead` seconds. False if this fighter has no such clip. */
  own(name: string, { lead = .1, hit = .5, follow = .1, from = 0, hold = false, /** stop the clip where the blow lands */ stop = false } = {}) {
    const c = this.model.clips.get(name); if (!c) return false; const start = c.duration * from, rate = c.duration * (hit - from) / Math.max(.02, lead); this.model.play(name, { fade: 0, at: start, rate }); this.resting = false; this.ease(Math.min(.2, Math.max(.05, lead)));
    this.act = { left: lead + follow, hold, stop: stop ? lead : 0, t: 0, lead: Math.max(.02, lead), rate }; return true;
  }
  /** how long one of the model's clips is, in seconds */
  lasts(name: string) { return this.model.clips.get(name)?.duration ?? 0; }
  private ease(seconds: number) { this.soft = this.softFor = seconds; }
  /** lets go of the clip; the pose underneath takes over */
  free() { if (this.act && this.look?.ride) { this.act = null; this.perch(this.pose); } this.act = null; }
  /** the clip for a move, in the body the fighter has right now */
  clip(id: string) { return (this.mecha && this.look.mecha?.clips[id]) || this.look.clips[id]; }
  /** Lola's e-bike turned robot */
  get mecha() { return this.robot; } set mecha(on: boolean) { if (on === this.robot || !this.look.mecha) return; this.robot = on; this.perch(this.pose); }
  private robot = false; private settle = 0; private calm = 0;
  /** A fighter who never leaves the saddle takes every pose from the model's own clips: it runs into the right moment of one and holds it. */
  private perch(n: PoseName, fade = .07) {
    const L = this.look, [clip, at] = (this.robot ? L.mecha!.poses[n] ?? L.mecha!.poses.idle : L.ride![n] ?? L.ride!.idle)!, len = this.lasts(clip) || 1, T = fade ? Math.max(.12, Math.min(.24, this.time)) : .11; this.ease(fade ? T : 0);
    if (at === 0) { this.model.play(clip, { fade: 0, loop: true, at: this.t % len }); this.settle = 0; } else { this.model.play(clip, { fade: 0, at: len * Math.max(0, at - .22), rate: len * Math.min(at, .22) / T }); this.settle = T; }
  }
  private rest(on: boolean) { if (this.look?.ride) return; if (on && !this.resting) { this.model.play('Idle', { fade: 0, loop: true, at: this.t % (this.lasts('Idle') || 1) }); this.resting = true; this.ease(.2); } }
  tip(n: Joint, out = new V()) {
    const hand = n[1] === 'o' && n[2] === 'r', b = this.model.bones.get(`${n.endsWith('R') ? 'Right' : 'Left'}${hand ? 'Hand' : 'ToeBase'}`)!, p = this.model.bones.get(`${n.endsWith('R') ? 'Right' : 'Left'}${hand ? 'ForeArm' : 'Foot'}`)!;
    out.setFromMatrixPosition(b.matrixWorld); if (hand) { this.tmp.setFromMatrixPosition(p.matrixWorld); out.add(this.tmp.subVectors(out, this.tmp).normalize().multiplyScalar(n === 'foreR' ? this.look.reach ?? .16 : .16)); } return out;
  }
  mid(out = new V()) { return out.set(this.x, this.body.position.y * SIZE, this.z); }

  update(dt: number) {
    const c = this.c, g = this.goal; this.t += dt;
    for (let i = 0; i < c.length; i++) { const p = pull(this.time * SHARE[i], 1, dt, this.p), d = this.cur[i] - g[i], v = this.speed[i]; this.cur[i] = g[i] + d * p.xx + v * p.xv; this.speed[i] = d * p.vx + v * p.vv; c[i] = this.cur[i]; }
    if (dt > 0) { const f = Math.min(1, dt * 18); this.vx += ((this.x - this.lx) / dt - this.vx) * f; this.vy += ((this.y - this.ly) / dt - this.vy) * f; this.lx = this.x; this.ly = this.y; }
    const jump = this.jump, W = (s: Weight, to: number, time: number, damping = 1) => jump ? s.set(to) : s.to(to, time, dt, damping); this.jump = false;
    const X = W(this.sx, this.x, .055), H = W(this.sy, this.y, .055), Z = W(this.sz, this.z, .07); this.turnA = W(this.sTurn, this.face > 0 ? 0 : Math.PI, .19);
    // a turn in the air ends where it started: count the whole turns out instead of winding back
    const wound = (s: Weight, now: number, was: number) => { if (now === 0 && Math.abs(was) > .3) s.x -= Math.round(s.x / (2 * Math.PI)) * 2 * Math.PI; return W(s, now, .05); }, spin = wound(this.sSpin, this.spin, this.wasSpin), whirl = wound(this.sWhirl, this.whirl, this.wasWhirl); this.wasSpin = this.spin; this.wasWhirl = this.whirl;
    this.alive(c, dt, H, W);
    // the clip underneath: it winds up slowly, strikes fast, and carries on at its own speed
    const A = this.act; if (A) { A.t += dt; this.model.pace(A.t < A.lead ? A.rate * (.62 + .76 * A.t / A.lead) : 1 + (A.rate * 1.38 - 1) * Math.exp(-(A.t - A.lead) * 11)); }
    if (this.act?.stop && (this.act.stop -= dt) <= 0) this.act.stop = 1e-9; if (this.act?.stop === 1e-9) this.model.halt();
    if (this.act && !this.act.hold && (this.act.left -= dt) <= 0) this.free(); if (this.settle > 0 && !this.act && (this.settle -= dt) <= 0) this.model.pace(this.pose === 'down' ? 0 : .07); if (this.idle && !this.act) this.rest(true); else if (!this.idle && !this.act) this.resting = false;
    const ride = !!this.look?.ride, want = ride || this.act || this.idle ? 1 : 0; this.w = jump ? this.blend.set(want) : this.blend.to(want, this.act ? Math.min(.16, this.act.lead * .8) : this.idle ? .34 : .17, dt); if (ride || Math.abs(want - this.w) < .004) this.w = want; const w = this.w, lay = ride ? .32 : 1 - w, drag = Math.max(-.26, Math.min(.26, (this.fast.x - this.slow.x) * .03));
    this.body.rotation.set(c[17] * lay, this.turnA - c[16] * Math.cos(this.turnA) * lay + whirl, c[0] * lay + spin + (ride ? drag * .4 : drag));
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
    this.weigh(dt, jump);
    const sq = this.squash; this.body.scale.set(1 + sq * .5, 1 - sq * .6, 1 + sq * .5); this.squash *= Math.exp(-dt * 11);
    this.body.position.y = 0; this.root.position.set(X + (this.jit ? Math.sin(this.t * 190) * this.jit : 0), 0, Z); this.root.updateMatrixWorld(true); const s = SIZE;
    if (ride) this.body.position.y = H / s + this.hipH;
    else {
      // stand on whatever part of the body is lowest; in the air the hips lead and the body turns about them
      let low = 1e9; for (const [b, r] of this.feet) low = Math.min(low, b.matrixWorld.elements[13] - r * s); for (const [b, r] of this.low) low = Math.min(low, b.matrixWorld.elements[13] - r * s);
      const floor = -low / s, air = smooth((H - .1) / .7), lift = W(this.sLift, floor * (1 - air) + this.hipH * .92 * air, .06); this.body.position.y = Math.max(floor, H / s + lift);
    }
    this.root.updateMatrixWorld(true); if (!ride) this.plant(dt, H, jump); this.model.white.value = Math.min(1, this.white * .95 + this.flash * .6);
  }
  private p: Pull = { xx: 1, xv: 0, vx: 0, vv: 1 };
  /** what a body does without being told: it breathes, its weight drags behind when it is thrown about, and its legs run when it runs */
  private alive(c: number[], dt: number, H: number, W: (s: Weight, to: number, time: number, damping?: number) => number) {
    const t = this.t; W(this.fast, this.vx, .08); W(this.slow, this.vx, .34);
    const b = Math.sin(t * 2.3); c[1] += b * .02; c[3] -= b * .02; c[4] += Math.sin(t * 2.3 - .5) * .035; c[7] += Math.sin(t * 2.3 - .8) * .035; c[2] += Math.sin(t * 1.15) * .03;
    // getting up: the knees come in and the chest folds before the body is upright
    if (H < .2 && c[0] > .4 && STANDS.has(this.pose)) { const k = Math.sin(Math.PI * Math.min(1, c[0] / 1.5)); c[1] -= k * .75; c[3] += k * .3; c[10] += k * 1.3; c[12] += k * 1.7; c[13] += k * .8; c[15] += k * 1.3; }
    const on = this.pose === 'dash' && H < .12, r = W(this.runs, on && Math.abs(this.vx) > 1.5 ? 1 : 0, .1); if (on) this.run += Math.min(Math.abs(this.vx) * 1.9, 30) * dt; else if (r < .02) this.run = 0;
    if (r > .02) { const k = (1 - Math.cos(this.run)) / 2 * r; for (const n of [10, 12]) { const R = c[n], L = c[n + 3]; c[n] += (L - R) * k; c[n + 3] += (R - L) * k; } }
  }
  /** gives every joint its weight: the last step before the body is drawn */
  private weigh(dt: number, jump: boolean) {
    const a = this.all, soft = this.softFor > 0 ? Math.max(0, this.soft / this.softFor) : 0, more = this.softFor * soft * soft; this.soft = Math.max(0, this.soft - dt); for (let i = 0; i < WEIGHTS.length; i++) pull(WEIGHTS[i][1] + more, WEIGHTS[i][2], dt, this.pulls[i]);
    for (let i = 0; i < a.length; i++) { const b = a[i], hid = b.scale.x < .05; if (jump || hid || this.gone[i]) this.swings[i].set(b.quaternion); else b.quaternion.copy(this.swings[i].to(b.quaternion, this.pulls[this.kind[i]])); this.gone[i] = hid ? 1 : 0; }
    if (this.hipI >= 0) { const p = a[this.hipI].position, [x, y, z] = this.hipAt, T = .04 + more; if (jump) { x.set(p.x); y.set(p.y); z.set(p.z); } else p.set(x.to(p.x, T, dt), y.to(p.y, T, dt), z.to(p.z, T, dt)); }
  }
  /** Feet that stand stay where they are. When the body has moved too far from one, it takes a step; at a run they follow freely. */
  private plant(dt: number, H: number, jump: boolean) {
    const s = SIZE, turning = Math.abs(this.sSpin.x) > .25 || Math.abs(this.sWhirl.x) > .25, stands = H < .05 && !turning && (!!this.act || !!this.idle || STANDS.has(this.pose)), quick = Math.abs(this.sx.v) > 5; this.side.set(0, 0, 1).applyQuaternion(this.body.quaternion);
    this.legs.forEach((f, n) => {
      const e = f.foot.matrixWorld.elements, x = e[12], y = e[13], z = e[14], over = y - f.rest * s, other = this.legs[1 - n], near = over < .24 && stands && !this.act; const press = jump ? f.press.set(near ? 1 : 0) : f.press.to(near ? 1 : 0, .12, dt), down = stands && !quick && (over < .06 || near);
      if (jump) { f.on = false; f.ox = f.oz = 0; f.step = 1; f.high = 0; }
      if (f.step < 1) { f.step = Math.min(1, f.step + dt / .15); const q = 1 - smooth(f.step); f.ox = f.from[0] * q; f.oz = f.from[1] * q; if (f.step >= 1) f.on = false; }
      else if (f.on) { f.ox = f.x - x; f.oz = f.z - z; const far = Math.hypot(f.ox, f.oz); if (!down || far > .5 || (far > .13 && (!other || other.step >= 1))) { f.from = [Math.max(-.6, Math.min(.6, f.ox)), Math.max(-.6, Math.min(.6, f.oz))]; f.step = 0; f.on = false; f.high = down ? Math.min(.13, .04 + far * .35) : 0; } }
      else if (down) { f.on = true; f.x = x + f.ox; f.z = z + f.oz; }
      const up = f.step < 1 ? Math.sin(f.step * Math.PI) * f.high : 0, dy = up - (over > 0 ? over * press : 0); if (Math.abs(f.ox) + Math.abs(f.oz) + Math.abs(dy) < .003) return;
      stand(f.hip, f.knee, f.foot, this.to.set(x + f.ox, y + dy, z + f.oz), this.side);
    });
  }
  private mix: Snap[] = Array.from({ length: 200 }, () => ({ q: new Q(), p: new V(), s: new V() }));
  /** pose numbers to bones */
  private bend(c: number[], dt: number) {
    const D = this.D, e = this.e, set = (l: Limb, x: number, y: number, z: number, up?: Limb) => { D[l].setFromEuler(e.set(x, y, z, 'ZXY')); if (up) D[l].premultiply(D[up]); };
    set('hips', 0, c[2] * .38, c[1] * .22); set('chest', 0, c[2], c[1]); set('head', 0, -c[2] * .75, c[3], 'chest'); set('armR', -c[5], 0, c[4], 'chest'); set('foreR', 0, 0, c[6], 'armR'); set('armL', c[8], 0, c[7], 'chest'); set('foreL', 0, 0, c[9], 'armL');
    set('legR', -c[11], 0, c[10]); set('shinR', 0, 0, -c[12], 'legR'); set('legL', c[14], 0, c[13]); set('shinL', 0, 0, -c[15], 'legL');
    const fl = Math.max(0, 1 - this.sy.x * 3); for (const s of ['R', 'L'] as const) { const o = s === 'R' ? 10 : 13, tot = c[0] + this.sSpin.x + c[o] - c[o + 2]; set(`foot${s}`, 0, 0, fl * Math.max(-.9, Math.min(.9, -tot)) + (1 - fl) * -.55, `shin${s}`); }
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
  show(v: boolean) { if (v && !this.root.visible) this.jump = true; this.root.visible = v && !this.banned; }
  dispose() { this.ghosts?.dispose(); this.model.dispose(); this.root.removeFromParent(); }
}
const snap = (b: THREE.Bone): Snap => ({ q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone() });
