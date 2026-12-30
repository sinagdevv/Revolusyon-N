import * as THREE from 'three';
import type { Engine, Stage } from '../engine';
import { loadModel, inSelectTier } from '../assets';
import { loadFighter, releaseFighter } from '../loader/fighters';
import { brushSheet, rng, tex } from '../paint';
import { GLOW, WetGround } from '../ground';
import { fontsReady } from '../sheets';
import { Spring, Spring3 } from '../spring';
import { FighterModel } from '@/battle/show/model';
import { Rest, type Shape } from '@/battle/show/rest';
import { CAST } from '@/battle/rules/cast';
import { dress, keyLight, lamp } from './set';
import { demoClip, gestureGap, IDLE_RATE, pickGesture } from './gestures';
import { by } from '@/battle/rules/rules';
import { LOOKS } from '@/battle/show/looks';
import { barangayLife } from './barangay-life';

const clamp = THREE.MathUtils.clamp, smooth = (t: number) => t * t * (3 - 2 * t), FIRE = new THREE.Vector3(0, .7, .35);
const sit = (hips: number, o: Partial<Shape> = {}): Shape => ({ hips, lean: .3, thighL: [.42, -.12, 1], shinL: [.06, -1, -.05], thighR: [-.42, -.12, 1], shinR: [-.06, -1, .02], armL: [.38, -.95, .42], foreL: [-.12, -.42, 1], armR: [-.38, -.95, .42], foreR: [.12, -.3, 1], ...o });
const stand = (o: Partial<Shape> = {}): Shape => ({ hips: .93, lean: .03, thighL: [.1, -1, .04], shinL: [.02, -1, -.04], thighR: [-.12, -1, .0], shinR: [-.03, -1, -.03], armL: [.26, -1, .02], foreL: [.08, -1, .3], armR: [-.26, -1, .02], foreR: [-.06, -1, .3], ...o });
/** Where each fighter spends the evening. `turn` is added to facing the fire; `view` is where the camera stands when they are picked, as an angle from straight ahead. */
interface Seat { x: number; z: number; turn?: number; rest?: Shape; clip?: string; pose: string; view: number; h?: number }
const SEATS: Record<string, Seat> = {
  'marites': { x: -3.75, z: .95, clip: 'Hold', pose: 'SpreadRumor', view: .15 },
  'hoardencia': { x: -2.95, z: -1.0, clip: 'Hold', turn: .25, pose: 'MembersOnly', view: .1 },
  'suga-roll': { x: -1.75, z: -1.45, rest: sit(.56, { armR: [-.25, -.9, .5], foreR: [.35, .35, 1], lean: .42 }), pose: 'Jackpot777', view: .1 },
  'lola-volta': { x: 2.05, z: -3.15, turn: .35, pose: 'HornBlast', view: -.3 },
  'boy-bakal': { x: .95, z: -1.75, rest: sit(.56, { lean: .34 }), pose: 'Overtime', view: -.05 },
  'promptita': { x: -.72, z: -2.35, clip: 'Hold', pose: 'Generate', view: -.62 },
  'mayor-bulsa': { x: 2.72, z: -.52, rest: sit(.66, { lean: .02, thighL: [.6, -.1, 1], thighR: [-.6, -.1, 1], armL: [.75, -.8, .45], armR: [-.75, -.8, .45] }), pose: 'Approved', view: -.1 },
  'tomas-tagay': { x: 3.45, z: .7, turn: .55, pose: 'BottomsUp', view: -.15 },
};
/** short hover reactions (played ~1s, then back to idle) */
const REACT: Record<string, string> = { 'marites': 'FanGust', 'promptita': 'PhoneFlash', 'lola-volta': 'MechaIdle', 'mayor-bulsa': 'Bribe', 'boy-bakal': 'Overtime', 'tomas-tagay': 'BottomsUp', 'hoardencia': 'MembersOnly', 'suga-roll': 'CoinScatter' };
/** confirm signature per fighter: clips to try in order, then burst: colours, spawn height, spread, rise (negative falls), size */
const SIG: Record<string, { clips: string[]; c: [string, string]; y: number; spread: number; rise: number; size: number }> = {
  'marites': { clips: ['FanGust'], c: ['#b57cff', '#ff9ad8'], y: 1.15, spread: 1.1, rise: .2, size: .09 },
  'hoardencia': { clips: ['ThatsMine', 'BagSwing'], c: ['#ffcf4a', '#e0243c'], y: 1.1, spread: 1.2, rise: .1, size: .08 },
  'suga-roll': { clips: ['Jackpot777'], c: ['#ffd23a', '#fff2a0'], y: 1.05, spread: 1.0, rise: .8, size: .08 },
  'promptita': { clips: ['PhoneFlash', 'Generate'], c: ['#38e8ff', '#9a7bff'], y: .85, spread: 1.3, rise: -.5, size: .06 },
  'boy-bakal': { clips: ['PileDriver', 'SteelSwing'], c: ['#ff8a22', '#b89a78'], y: .95, spread: 1.4, rise: .3, size: .07 },
  'lola-volta': { clips: ['HornBlast'], c: ['#3ee0ff', '#7ab8ff'], y: 1.1, spread: 1.3, rise: 0, size: .07 },
  'mayor-bulsa': { clips: ['Approved', 'RubberStamp'], c: ['#3fcf6a', '#ffd23a'], y: 1.15, spread: 1.2, rise: .4, size: .09 },
  'tomas-tagay': { clips: ['ChairSwing', 'BottomsUp'], c: ['#ffb02e', '#ffe08a'], y: 1.0, spread: 1, rise: -.6, size: .07 },
};
const NB = 40;
/** the clip a skill's hover demo plays: the one the fight itself plays (so the preview is the move), else the stand-in */
export const selectClip = (who: string, moveId: string) => LOOKS[who]?.clips[moveId]?.[0] ?? demoClip(who, moveId);
interface Who { free: number; id: string; m: FighterModel; seat: Seat; rest?: Rest; sit: Spring; turn: Spring; lit: Spring; home: number; posing: number; bg: boolean; full: Promise<void> | null; gap: number; shade: THREE.Mesh; tall: number }

/** Character select: everyone round an ihawan in the barangay at night. */
export class Barangay implements Stage {
  readonly scene = new THREE.Scene(); readonly who: Who[] = []; hover: string | null = null; private chosen: string | null = null; private own: { dispose(): void }[] = []; private ground: WetGround;
  private life?: ReturnType<typeof barangayLife>; private fireLight = lamp('#ff7a30', 40, 10.5, [0, 1.25, .45]); private spot = new THREE.SpotLight('#fff', 0, 9, .42, .7, 1.2); private flames: THREE.Mesh[] = []; private fu = { tm: { value: 0 }, br: { value: brushSheet() } };
  private smoke: THREE.InstancedMesh; private embers: THREE.InstancedMesh; private puffs: number[] = []; private sparks: { a: number; x: number; z: number; s: number }[] = []; private o = new THREE.Object3D(); private col = new THREE.Color();
  private pos = new Spring3(); private look = new Spring3(); private goal = new THREE.Vector3(); private goalLook = new THREE.Vector3(); private fov = new Spring(40); private lean = new THREE.Vector2(); private pointer = new THREE.Vector2(); private intro = 0; private near = new Spring(0); private dead = false; private punch = 0; private pinch = 0; private prevHover: string | null = null; private v = new THREE.Vector3();
  private burst: THREE.Points; private bv = new Float32Array(NB * 3); private bt = 0; private bs = { g: 0, size: .08 };

  static async load(e: Engine) {
    const [set, ...ms] = await Promise.all([loadModel('/models/scenes/barangay.glb'), ...inSelectTier(() => CAST.map(f => FighterModel.load(f.id))), fontsReady()] as const) as unknown as [Awaited<ReturnType<typeof loadModel>>, ...FighterModel[]];
    const b = new Barangay(e, set.scene, ms.slice(0, CAST.length)); b.update(.001, 0); await e.warm(b.scene); return b;   // one update first: it colours the smoke, which changes its shader
  }
  private constructor(private e: Engine, set: THREE.Group, models: FighterModel[]) {
    const s = this.scene; s.background = new THREE.Color('#0d2029'); s.fog = new THREE.FogExp2('#123039', .024); const sky = nightSky(); this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky, dress(set, this.own, { glow: 1.25 }));
    this.ground = new WetGround(new THREE.PlaneGeometry(60, 50).rotateX(-Math.PI / 2).translate(0, 0, -8), yard(), .55); s.add(this.ground.mesh);
    { const g = new THREE.PlaneGeometry(60, 14).rotateX(-Math.PI / 2).translate(0, -.02, 23), m = new THREE.MeshStandardMaterial({ color: '#1b252b', roughness: .95 }); this.own.push(g, m); s.add(new THREE.Mesh(g, m)); }   // the way in, which only a tall screen sees
    // light: a cold night, one ember at the centre, small warm and blue pools at the edges
    s.add(new THREE.HemisphereLight('#3f8a9e', '#141a22', .8)); const moon = keyLight('#5fb4cc', 1.7, [9, 14, -9], 13); s.add(moon, this.fireLight, lamp('#ffb45e', 16, 9, [-1.6, 2.1, -4.9]), lamp('#4fa8ff', 9, 6, [-5.1, 1.5, -2.1]), this.spot, this.spot.target);
    const shadeMap = tex(64, 128, (g, w, h) => { const q = g.createRadialGradient(w / 2, h * .8, 2, w / 2, h * .62, h * .6); q.addColorStop(0, 'rgba(0,0,0,.92)'); q.addColorStop(.45, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), shadeMat = new THREE.MeshBasicMaterial({ map: shadeMap, color: '#06090d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), shadeGeo = new THREE.PlaneGeometry(1.15, 3).rotateX(-Math.PI / 2).translate(0, 0, -1.1); this.own.push(shadeMap, shadeMat, shadeGeo);
    for (const m of models) {
      const seat = SEATS[m.id], home = Math.atan2(FIRE.x - seat.x, FIRE.z - seat.z) + (seat.turn ?? 0); m.root.position.set(seat.x, 0, seat.z); m.root.rotation.y = home; m.light(0);
      const shade = new THREE.Mesh(shadeGeo, shadeMat); shade.position.set(seat.x, .015, seat.z); shade.rotation.y = Math.atan2(FIRE.x - seat.x, FIRE.z - seat.z); shade.renderOrder = 1; s.add(shade, m.root);
      const rest = seat.rest && new Rest(m, seat.rest); m.play(seat.clip ?? 'Idle', { loop: true, fade: 0, at: Math.random(), rate: IDLE_RATE[m.id] ?? 1 }); m.update(.01); m.root.updateMatrixWorld(true); const tall = m.bones.get('Head')!.getWorldPosition(new THREE.Vector3()).y + .3;
      this.who.push({ free: 0, id: m.id, m, seat, rest, sit: new Spring(1), turn: new Spring(0), lit: new Spring(0), home, posing: 0, bg: false, full: null, gap: gestureGap(m.id), shade, tall });
    }
    // the fire: painted tongues that climb through a hard-edged ramp of colours
    const fm = new THREE.ShaderMaterial({ uniforms: this.fu, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=modelMatrix[3].z*3.7+modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D br;uniform float tm;varying vec2 vUv;varying float vS;void main(){vec2 u=vUv;float a=texture2D(br,vec2(u.x*.16+vS,u.y*.13-tm*.33)).r,b=texture2D(br,vec2(u.x*.3-vS,u.y*.24-tm*.61)).g;float x=(u.x-.5)+(a-.5)*.55*u.y;float w=.34*(1.-pow(u.y,1.25))*smoothstep(-.12,.1,u.y);float d=1.-abs(x)/max(w,.001);d+=(b-.5)*1.1*u.y;float k=d-u.y*.35;if(k<.05)discard;vec3 c=k>.74?vec3(4.2,2.9,1.3):k>.42?vec3(3.4,1.35,.28):k>.2?vec3(2.3,.55,.1):vec3(1.1,.16,.05);gl_FragColor=vec4(c,k<.2?.75:.95);}` }); this.own.push(fm);
    for (const [x, z, w, h] of [[0, 0, .95, 1.15], [-.12, .32, .6, .72], [.12, -.3, .62, .78]]) { const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0); this.own.push(g); const f = new THREE.Mesh(g, fm); f.position.set(x, .6, .35 + z); f.layers.enable(GLOW); f.renderOrder = 6; this.flames.push(f); s.add(f); }
    const st = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.42)'); r.addColorStop(.5, 'rgba(255,255,255,.17)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, fog: false }), em = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.7, .4) }), pg = new THREE.PlaneGeometry(1, 1); this.own.push(st, sm, em, pg);
    for (let i = 0; i < 26; i++) this.puffs.push(i / 26); this.smoke = new THREE.InstancedMesh(pg, sm, 26); this.smoke.frustumCulled = false; this.smoke.renderOrder = 7; const R = rng(8); for (let i = 0; i < 60; i++) this.sparks.push({ a: R(), x: R() - .5, z: R() - .5, s: R() }); this.embers = new THREE.InstancedMesh(pg, em, 60); this.embers.frustumCulled = false; s.add(this.smoke, this.embers);
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NB * 3), 3));
      const t = tex(32, 32, (c, w) => { const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
      const m = new THREE.PointsMaterial({ map: t, vertexColors: true, size: .08, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); this.own.push(g, t, m);
      this.burst = new THREE.Points(g, m); this.burst.frustumCulled = false; this.burst.visible = false; this.burst.renderOrder = 8; s.add(this.burst); }
    addEventListener('pointermove', this.onMove, { passive: true });
  }
  private onMove = (e: PointerEvent) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };
  /** call when this becomes the screen. `arrive` comes out of the alley at a run */
  enter(arrive: boolean) { this.e.post.reset(.1, 160, 34, this.e.cam); this.intro = arrive && !this.e.settings.reducedMotion ? 0 : 1; this.hover = null; this.chosen = null; this.near.set(0); this.wide(this.e.cam); if (this.intro === 0) { this.goal.set(.1, 1.8, 19); this.goalLook.y += .5; } this.pos.set(this.goal); this.look.set(this.goalLook); if (this.intro === 0) this.pos.push(0, 0, -11); this.settle(); }
  /** everyone back to their seat */
  private settle() { this.bt = 0; this.burst.visible = false; for (const w of this.who) { w.m.tint(false); w.sit.set(1); w.turn.set(0); w.posing = 0; w.bg = false; w.gap = gestureGap(w.id); w.m.play(w.seat.clip ?? 'Idle', { loop: true, fade: 0, at: Math.random() }); } }
  /** Glides to a fighter, who gets up, turns round and shows off; null goes back to the whole ring. */
  choose(id: string | null) {
    const old = this.who.find(w => w.id === this.chosen), w = this.who.find(w => w.id === id), keep = !w && !!old && old.id === this.sent && old.posing > 0; if (w) this.sent = null; if (!keep) { this.bt = 0; this.pinch = 0; this.burst.visible = false; } if (old && old !== w && !keep) { old.m.play(old.seat.clip ?? 'Idle', { loop: true, fade: .4 }); old.posing = 0; old.bg = false; old.m.tint(false); }
    this.chosen = w ? w.id : null; this.hover = null; if (w && w !== old) this.punch = 1; if (w && w !== old) { w.bg = false; w.posing = w.m.play(w.seat.pose, { fade: .35 }) + .5; }
  }
  /** pick flourish plus a quick camera punch-in; returns how long it lasts (s). Later calls cancel earlier ones: the countdown lives in `posing`, no timers. */
  confirm(id: string) {
    const w = this.who.find(w => w.id === id), sg = SIG[id]; if (!w || !sg) return 0; this.bt = 0; this.burst.visible = false;
    void this.combat(w); let d = 0; for (const c of [...sg.clips, w.seat.pose, LOOKS[id]?.win]) if (c && (d = w.m.play(c, { fade: .2 })) > 0) break;   // a clip the GLB lacks plays nothing: fall back to the pick pose
    if (d <= 0) return 0; w.bg = false; w.posing = d + .2; this.pinch = 1; this.sent = id;
    if (!this.e.settings.reducedMotion) {
      const a = this.burst.geometry.attributes.color as THREE.BufferAttribute, k = [new THREE.Color(sg.c[0]), new THREE.Color(sg.c[1])], f = w.m.root.rotation.y, r = w.m.root.position, bv = this.bv;
      const P = (this.burst.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < NB; i++) { const an = (Math.random() - .5) * 2.6 + f, sp = (.4 + Math.random() * .9) * sg.spread, h = i * 3;   // out in front, in a fan: never up at the face
        P[h] = r.x + Math.sin(f) * .2; P[h + 1] = sg.y + (Math.random() - .5) * .15; P[h + 2] = r.z + Math.cos(f) * .2; bv[h] = Math.sin(an) * sp; bv[h + 1] = sg.rise * (.5 + Math.random()) + (Math.random() - .3) * .4; bv[h + 2] = Math.cos(an) * sp; const c = k[i & 1]; a.setXYZ(i, c.r * 1.4, c.g * 1.4, c.b * 1.4); }
      a.needsUpdate = true; this.bt = 1; this.bs.size = sg.size; (this.burst.material as THREE.PointsMaterial).size = sg.size; this.burst.visible = true;
    }
    return d;
  }
  private demoing = false; private want = '';
  /** the select tier has only the idle/pose/gesture clips; the move demos come from the combat GLB, fetched once (the fight reuses that download) and its clips added to the same rig */
  private combat(w: Who) { return w.full ??= loadFighter(w.id, 'combat').then(g => { for (const c of g.animations) if (!w.m.clips.has(c.name)) w.m.clips.set(c.name, c); }).catch(() => { /* demos stay idle */ }); }
  /** the fighter whose pick flourish is still playing after the step moved on: they stay up and facing us until it ends */
  private sent: string | null = null;
  /** shows a skill with its clip (cap 2.6 s, supers 3 s), then the expiry in update() blends back to idle; a newer call just replaces it (no timers). '' = pointer left the list: back to idle in .3 s */
  demo(moveId: string) { const w = this.who.find(w => w.id === this.chosen); this.want = moveId; if (!w) return; if (!moveId) { if (this.demoing && w.posing > .3) w.posing = .3; return; } const c = selectClip(w.id, moveId); if (c && !w.m.clips.has(c) && !w.full) { setTimeout(() => { if (this.want === moveId && this.chosen === w.id) void this.combat(w).then(() => { if (this.want === moveId && this.chosen === w.id) this.demo(moveId); }); }, 350); return; } /* a pointer sweeping over the list must not start the big download: only a rest of 350 ms on one skill does */ const d = c ? w.m.play(c, { fade: .12 }) : 0; if (!d) return; this.demoing = true; w.bg = false; w.posing = Math.min(d, by(w.id)[moveId]?.kind === 'super' ? 3 : 2.6) + .1; }
  tint(id: string, on: boolean) { this.who.find(w => w.id === id)?.m.tint(on); }
  /** the fighter under a point of the window, given as -1..1 */
  at(x: number, y: number): string | null {
    let best: string | null = null, bz = 9; for (const w of this.who) { const r = this.box(w); if (r && x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1 && r.z < bz) { bz = r.z; best = w.id; } } return best;
  }
  private box(w: Who) { const c = this.e.cam, p = w.m.root.position, a = this.v.set(p.x, .1, p.z).project(c), y0 = a.y, z = a.z; if (z > 1) return null; const top = w.rest && w.seat.rest!.hips < .8 ? 1.35 : w.tall, b = this.v.set(p.x, top, p.z).project(c), h = (b.y - y0) * .24 / c.aspect * 1.25; return { x0: b.x - h, x1: b.x + h, y0, y1: b.y, z }; }
  /** where to hang a fighter's name, in CSS pixels */
  label(id: string, W: number, H: number) { const w = this.who.find(w => w.id === id), r = w && this.box(w); return r ? { x: (r.x0 + r.x1 + 2) / 4 * W, y: (1 - r.y1) / 2 * H } : null; }
  private wide(c: THREE.PerspectiveCamera) { const k = clamp(1.6 / c.aspect, 1, 2.75), z = 7.4 + (k - 1) * 5.2; this.goal.set(0, 1.75 + (k - 1) * .9, z); this.goalLook.set(0, 1.02 + (c.aspect < 1 ? -.2 : -.12), -.6); }
  /** where a walk into the barangay starts: just inside its arch */
  get gate() { this.wide(this.e.cam); return this.goal.z + 6; }
  lens(aspect: number) { return clamp(40 * (1 + (1.6 / aspect - 1) * .28), 38, 58); }
  /** gets the place ready to be seen from outside, through the arch */
  before() { this.hover = this.prevHover = this.chosen = null; this.near.set(0); this.settle(); }
  /** carries on a walk that began outside, from the same spot, looking the same way at the same speed */
  walkIn(at: THREE.Vector3, dir: THREE.Vector3, speed: number) { const c = this.e.cam; this.e.post.reset(.1, 160, 34, c); this.intro = 0; this.pos.set(at); this.look.set(this.v.copy(dir).multiplyScalar(at.z + .6).add(at)); this.pos.push(0, 0, -speed); this.look.push(0, 0, 0); this.fov.set(c.fov); c.position.copy(at); c.lookAt(this.look.at); c.updateMatrixWorld(); }
  /** `through`: only move the people and the fire, for someone looking in with that camera */
  update(dt: number, t: number, through?: THREE.PerspectiveCamera) {
    const { e, v } = this, cam = through ?? e.cam, set = e.settings, still = set.reducedMotion, u = e.post.u, m = still ? 0 : 1; if (!through) this.intro = Math.min(1, this.intro + dt / 2.6); const sel = this.who.find(w => w.id === this.chosen), nk = this.near.to(sel ? 1 : 0, still ? .01 : 1.1, dt);
    for (const w of this.who) {
      const on = w === sel, up = on || (w.id === this.sent && w.posing > 0), a = this.intro > .3 && (on || w.id === this.hover); const d = Math.atan2(cam.position.x - w.seat.x, cam.position.z - w.seat.z) - w.home, face = Math.atan2(Math.sin(d), Math.cos(d));
      w.turn.to(up ? face * .92 : 0, .8, dt); w.m.root.rotation.y = w.home + w.turn.x; const s = clamp(w.sit.to(up ? 0 : 1, .75, dt), 0, 1); w.lit.to(a ? 1 : sel ? -.2 : 0, .3, dt); w.m.light(clamp(w.lit.x, -.25, 1));
      // whoever was sitting steps clear of the seat
      const f = w.rest && w.seat.rest!.hips < .8 ? (1 - s) * .42 : 0; w.m.root.position.set(w.seat.x + Math.sin(w.m.root.rotation.y) * f, 0, w.seat.z + Math.cos(w.m.root.rotation.y) * f);
      if (this.hover !== this.prevHover && w.id === this.hover && !this.chosen && REACT[w.id] && (w.posing <= 0 || w.bg)) { const d = w.m.play(REACT[w.id], { fade: .15 }); w.posing = Math.min(3.2, Math.max(.9, d)); w.bg = false; w.gap = gestureGap(w.id) + 3; }   // the reaction runs for the clip's own length, and a background gesture never blocks it
      if (this.hover !== this.prevHover && w.id === this.prevHover && !this.chosen && !w.bg && w.posing > .35) w.posing = .35;   // pointer left the portrait: the reaction wraps up and blends back to idle
      if (w.posing > 0 && (w.posing -= dt) <= 0) { w.bg = false; this.demoing = false; w.m.play(w.seat.clip ?? 'Idle', { loop: true, fade: .3, rate: (IDLE_RATE[w.id] ?? 1) * (on ? .85 : 1) }); w.gap = gestureGap(w.id); }
      else if (w.posing <= 0 && !sel && this.intro > .3 && (w.gap -= dt) <= 0) { const g = pickGesture(w.id), d = g ? w.m.play(g, { fade: .3 }) : 0; w.gap = gestureGap(w.id); if (d > 0) { w.bg = true; w.posing = Math.max(.6, d - .3); } } w.m.update(dt); w.free += ((w.posing > 0 ? 1 : 0) - w.free) * (1 - Math.exp(-dt * 12)); w.rest?.apply(smooth(s), t + w.home * 3, w.free);
      const away = sel && !on ? blocks(cam.position, sel.m.root.position, w.m.root.position) || closer(cam, sel.m.root.position, w.m.root.position) : false; w.m.root.visible = w.shade.visible = !(away && nk > .35);
    }
    this.prevHover = this.hover; const lit = sel ?? this.who.find(w => w.id === this.hover); if (lit) { const p = lit.m.root.position; this.spot.color.set(CAST.find(f => f.id === lit.id)!.color).lerp(this.col.set('#fff'), .45); v.set(p.x, 4.2, p.z).lerp(cam.position, .35); this.spot.position.lerp(v, Math.min(1, dt * 12)); this.spot.target.position.lerp(this.v.set(p.x, .9, p.z), Math.min(1, dt * 12)); } this.spot.intensity += ((lit && this.intro > .3 ? 15 * (1 - this.pinch * .25) : 0) - this.spot.intensity) * Math.min(1, dt * 7);
    if (this.bt > 0) { const A = this.burst.geometry.attributes.position as THREE.BufferAttribute, P = A.array as Float32Array, bv = this.bv; for (let i = 0; i < NB * 3; i += 3) { P[i] += bv[i] * dt; P[i + 1] += bv[i + 1] * dt; P[i + 2] += bv[i + 2] * dt; bv[i] *= 1 - dt * 1.5; bv[i + 2] *= 1 - dt * 1.5; bv[i + 1] -= dt * .6; } A.needsUpdate = true; this.bt -= dt / 1.3; (this.burst.material as THREE.PointsMaterial).opacity = Math.max(0, this.bt); if (this.bt <= 0) { this.bt = 0; this.burst.visible = false; } }
    // fire, embers, smoke
    if (!still) this.fu.tm.value = t % 600; const fl = still ? 1 : .9 + .1 * Math.sin(t * 11) * Math.sin(t * 7.3) + .06 * Math.sin(t * 23); this.fireLight.intensity = 46 * fl * (1 - nk * .35) * (1 - this.pinch * .2); this.fireLight.position.x = Math.sin(t * 9) * .04 * m; (this.life ??= barangayLife(this.scene, { fire: this.fireLight.position, still: () => still, own: this.own, light: this.fireLight })).tick(t, dt); const yaw = Math.atan2(cam.position.x, cam.position.z - .35); for (const f of this.flames) { f.rotation.y = yaw; f.scale.set(1 - nk * .25, 1 - nk * .5, 1); }
    const { o, col } = this, N = Math.ceil(this.sparks.length * set.particles); this.embers.count = still ? 0 : N; this.sparks.forEach((p, i) => { p.a = (p.a + dt * (.16 + p.s * .2)) % 1; o.position.set(p.x * .4 + Math.sin(p.a * 9 + i) * .22 * p.a + p.a * p.a * .7, .75 + p.a * 3.4, .35 + p.z * .8); o.quaternion.copy(cam.quaternion); o.rotateZ(i + t); o.scale.set(.028, .012, 1).multiplyScalar((1 - p.a) * (.7 + p.s)); o.updateMatrix(); this.embers.setMatrixAt(i, o.matrix); }); this.embers.instanceMatrix.needsUpdate = true;
    this.smoke.count = set.particles > .05 ? Math.ceil(26 * set.particles) : 0; this.puffs.forEach((a, i) => { a = this.puffs[i] = (a + dt * .075 * (still ? .3 : 1)) % 1; o.position.set(a * a * 1.7 + Math.sin(a * 6 + i) * .22, 1.35 + a * 5.6, .2 - a * .9); o.quaternion.copy(cam.quaternion); o.rotateZ(i * 1.7); o.scale.setScalar((.55 + a * 2.7) * Math.min(1, a * 7, (1 - a) * 3)); o.updateMatrix(); this.smoke.setMatrixAt(i, o.matrix); const h = Math.exp(-a * 3) * (1 - nk * .7); this.smoke.setColorAt(i, col.setRGB(.025 + 1.5 * h, .06 + .42 * h, .07 + .08 * h)); }); this.smoke.instanceMatrix.needsUpdate = true; if (this.smoke.instanceColor) this.smoke.instanceColor.needsUpdate = true;
    if (through) { this.ground.on = set.quality !== 'low'; return this.ground.reflect(e.gl, this.scene, cam); }
    // camera
    this.lean.lerp(still ? v.set(0, 0, 0) as unknown as THREE.Vector2 : this.pointer, Math.min(1, dt * 2.4)); this.wide(cam); let fov = this.lens(cam.aspect);
    if (sel) {
      const p = sel.seat, big = sel.tall > 2 ? sel.tall / 1.95 : 1, a = p.view, wide = cam.aspect > 1.05, half = Math.tan(19 / 57.3), D = (wide ? 3.5 : 5.0) * big, dx = Math.sin(a), dz = Math.cos(a), side = wide ? half * D * cam.aspect * .3 : 0, drop = wide ? .1 : half * D * .5; fov = 38 - this.punch * 5 - this.pinch * 4;
      const sw = this.pinch * .18 * big; this.goal.set(p.x + dx * D + dz * (side + sw), .98 * big - drop + .12, p.z + dz * D - dx * (side + sw)); this.goalLook.set(p.x + dz * side, .92 * big - drop, p.z - dx * side);
    }
    this.goal.x += (Math.sin(t * .21) * .16 + this.lean.x * (sel ? .1 : .45)) * m; this.goal.y -= this.lean.y * (sel ? .05 : .16) * m; const T = still ? .01 : this.intro < 1 && !sel ? 2.4 : 1.15; this.pos.to(this.goal, T, dt); this.look.to(this.goalLook, T, dt); cam.position.copy(this.pos.at); cam.position.y = Math.max(.25, cam.position.y); this.punch = Math.max(0, this.punch - dt * 1.2); this.pinch = Math.max(0, this.pinch - dt * 2.5); cam.fov = this.fov.to(fov, T, dt); cam.lookAt(this.look.at); cam.updateProjectionMatrix();
    u.zoom.value = set.screenFx && !still ? clamp(-this.pos.speed.z * .004 - .012, 0, .05) : 0; this.ground.on = set.quality !== 'low'; this.ground.reflect(e.gl, this.scene, cam);
  }
  dispose() { if (this.dead) return; this.dead = true; removeEventListener('pointermove', this.onMove); this.who.forEach(w => { w.m.dispose(); releaseFighter(w.id, 'select'); }); this.ground.dispose(); this.smoke.dispose(); this.embers.dispose(); this.own.forEach(o => o.dispose()); }
}
/** is c standing between a and b, or right in front of a? */
const _v = new THREE.Vector3();
/** somebody nearer the camera than the chosen fighter and inside the picture would crowd the shot (a wide fighter's arm can enter from the edge) */
function closer(cam: THREE.PerspectiveCamera, sel: THREE.Vector3, c: THREE.Vector3) { if (cam.position.distanceTo(c) > cam.position.distanceTo(sel) - .3) return false; _v.copy(c).project(cam); return Math.abs(_v.x) < 1.25 && _v.z < 1; }
function blocks(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), t = ((c.x - a.x) * dx + (c.z - a.z) * dz) / (L * L); if (t < -.2 || t > .97) return false; return Math.abs((c.x - a.x) * dz - (c.z - a.z) * dx) / L < 1.5; }   // anyone nearer the camera than the chosen fighter and within 1.5 m of the line of sight (the Mayor alone is over a metre wide)
export function nightSky(a = '#07141c', b = '#123540', c = '#2a6068') {
  const R = rng(51), w = 2048, h = 1024, cols = [a, '#0c222c', b, '#1a4852', c];
  const t = tex(w, h, g => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(.6, b); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) { let x = R() * w, y = R() * h; const k = Math.min(4, Math.max(0, Math.floor(y / h * 4 + R() * 2 - .7))); g.strokeStyle = cols[k]; g.globalAlpha = .55; g.lineWidth = i < 400 ? 12 + R() * 28 : 2 + R() * 6; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 24; s++) { const f = Math.sin(x * .004 + y * .006) * .7 + .15; x += Math.cos(f) * 13; y += Math.sin(f) * 7; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1; for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(220,240,235,${.25 + R() * .6})`; const s = 1.5 + R() * 2.5; g.fillRect(R() * w, R() * h * .7, s, s); }
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(95, 95, 90, 40, 1, true, Math.PI * .4, Math.PI * 1.2), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.set(0, 34, 0); m.renderOrder = -1; return m;
}
/** packed earth and broken concrete */
function yard() {
  const R = rng(12), w = 2048, h = Math.round(w * 50 / 60); return tex(w, h, g => {
    g.fillStyle = '#5a5048'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.fillStyle = R() < .5 ? `rgba(24,26,32,${R() * .3})` : `rgba(156,132,100,${R() * .2})`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 3); g.fillRect(0, 0, 20 + R() * 170, 10 + R() * 70); g.restore(); }
    g.strokeStyle = 'rgba(18,18,22,.55)'; for (let i = 0; i < 46; i++) { let x = R() * w, y = R() * h; g.lineWidth = 1 + R() * 2.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - .5) * 70; y += (R() - .5) * 70; g.lineTo(x, y); } g.stroke(); }
  });
}
