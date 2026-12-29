import * as THREE from 'three';
import type { Engine } from '@/engine/engine';
import { tex } from '@/engine/paint';
import type { Style } from '../rules/types';
import type { Fighter, Joint } from './fighter';
import { HOT, type Tones } from './looks';
import { Props } from './props';

/** how much camera shake gets through: 0 under reduced motion, else the player's slider (read defensively) */
export const shakeGain = (s: { reducedMotion?: boolean; shake?: number }) => s.reducedMotion ? 0 : Math.min(1, Math.max(0, s.shake ?? 1));
const V = THREE.Vector3, rnd = (a: number, b: number) => a + Math.random() * (b - a), FONT = '"Bebas Neue","Arial Narrow",Arial';
type Uni = Record<string, THREE.IUniform>; type FxMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
export interface PutOpt { size?: number; ang?: number; a0?: number; sweep?: number; thick?: number; sq?: number; flip?: number; flat?: number; life?: number; wait?: number; col?: THREE.Color; col2?: THREE.Color }
export interface ShardOpt { col?: THREE.Color | THREE.Color[]; size?: number; life?: number; g?: number; drag?: number; st?: number; sp?: number; dir?: number; wide?: number; v?: number; up?: number }
/** what the choreography asks of the whole screen */
export interface Director { dimV: number; dimT: number; zoom: number; lineV: number; lineT: number; impT: number }
interface Echo { mat: THREE.MeshBasicMaterial; t: number; l: number; op: number; m: { mesh: THREE.SkinnedMesh; from: THREE.SkinnedMesh; still: Frozen }[] }
/** bones that keep the pose they were given, however the fighter moves on */
class Frozen extends THREE.Skeleton { override update() {} take(s: THREE.Skeleton) { THREE.Skeleton.prototype.update.call(s); if (!this.boneTexture) this.computeBoneTexture(); const to = this.boneMatrices!; to.set(s.boneMatrices!.subarray(0, Math.min(to.length, s.boneMatrices!.length))); this.boneTexture!.needsUpdate = true; } }

class Pool {
  readonly a: FxMesh[]; private i = 0;
  constructor(scene: THREE.Scene, n: number, g: THREE.BufferGeometry, make: () => THREE.ShaderMaterial) { this.a = Array.from({ length: n }, () => { const m = new THREE.Mesh(g, make()); m.visible = false; m.frustumCulled = false; m.renderOrder = 20; m.userData = { t: 0, life: 0 }; scene.add(m); return m; }); }
  get() { const m = this.a[this.i = (this.i + 1) % this.a.length]; m.visible = true; return m; }
  tick(dt: number) { for (const m of this.a) if (m.visible) { m.userData.t += dt; const p = m.userData.t / m.userData.life; if (p >= 1) m.visible = false; else m.material.uniforms.p.value = Math.max(0, p); } }
  clear() { for (const m of this.a) m.visible = false; }
}
const fxMat = (vs: string, fs: string, uniforms: Uni, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
const BB = `uniform float p,size,ang,flat_,flip,dz;varying vec2 q;
vec4 bb(vec2 v){float c=cos(ang),s=sin(ang);v.x*=flip;v=vec2(v.x*c-v.y*s,v.x*s+v.y*c)*size;
 if(flat_>.5)return projectionMatrix*modelViewMatrix*vec4(v.x,0.,v.y,1.);
 vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=v;m.z+=dz;return projectionMatrix*m;}`;
const uni = (): Uni => ({ p: { value: 0 }, size: { value: 1 }, ang: { value: 0 }, flat_: { value: 0 }, flip: { value: 1 }, dz: { value: .35 }, col: { value: new THREE.Color() }, col2: { value: new THREE.Color() }, a0: { value: 0 }, sweep: { value: 4 }, thick: { value: .35 }, sq: { value: 1 } });
const strip = (n: number, at: (i: number) => number) => { const p: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { p.push(at(i), 0, 0, at(i), 1, 0); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };

const TL = 14;
class Trail {
  private pos = new Float32Array(TL * 6); private al = new Float32Array(TL * 2); readonly m: FxMesh; private t = 0; private h: { p: THREE.Vector3; a: number }[] = []; private f!: Fighter; private jn!: Joint; private w = .14; private a = new V(); private b = new V(); private c = new V();
  constructor(scene: THREE.Scene) {
    const g = strip(TL - 1, () => 0); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.al, 1));
    this.m = new THREE.Mesh(g, fxMat('attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'uniform vec3 col;varying float a;void main(){gl_FragColor=vec4(mix(col,vec3(2.2),a*a*a),a*.85);}', { col: { value: new THREE.Color() } }, { blending: THREE.AdditiveBlending })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 19; scene.add(this.m);
  }
  go(f: Fighter, j: Joint, col: THREE.Color, t: number, w = .14) { this.f = f; this.jn = j; this.t = t; this.w = w; this.h = []; this.m.material.uniforms.col.value.copy(col); }
  clear() { this.t = 0; this.h = []; this.m.visible = false; }
  tick(dt: number, cam: THREE.Camera) {
    if (this.t <= 0 && !this.h.length) { this.m.visible = false; return; } this.t -= dt; const h = this.h;
    if (dt > 0) { if (this.t > 0) h.unshift({ p: this.f.tip(this.jn), a: 1 }); for (const q of h) q.a -= dt * 6.5; while (h.length > TL || h.length && h[h.length - 1].a <= 0) h.pop(); }
    const n = h.length; if (n < 2) { this.m.visible = false; return; } this.m.visible = true;
    for (let i = 0; i < TL; i++) { const q = h[Math.min(i, n - 1)], r = h[Math.min(i + 1, n - 1)], o = h[Math.max(0, Math.min(i, n - 1) - 1)]; this.a.copy(r.p).sub(o.p); this.b.copy(cam.position).sub(q.p); const c = this.c.crossVectors(this.a, this.b).normalize().multiplyScalar(this.w * Math.max(0, q.a) * (i >= n ? 0 : 1)); this.pos.set([q.p.x + c.x, q.p.y + c.y, q.p.z + c.z, q.p.x - c.x, q.p.y - c.y, q.p.z - c.z], i * 6); this.al[i * 2] = this.al[i * 2 + 1] = Math.max(0, q.a); }
    this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.al.needsUpdate = true;
  }
}

/** Everything that flies, flashes or cracks in a fight: slash arcs, wedge bursts, rings, shards, trails, afterimages, floor cracks, props and the dark sheet behind the fighters. */
export class Fx {
  /** what can be thrown, rolled and dropped */ readonly things = new Props(); private soft?: THREE.Texture;
  readonly slashes: Pool; readonly wedges: Pool; readonly rings: Pool; /** afterimages on */ after_ = true; /** how dark the place behind the fighters is kept, 0 to 1 */ dark = 0; shake = 0; fov = 0; roll = 0;
  private own: { dispose(): void }[] = []; private N: number; private shards: THREE.InstancedMesh; private S: { p: THREE.Vector3; v: THREE.Vector3; l: number; m: number; s: number; g: number; d: number; st: number; sp: number; a: number }[]; private si = 0; private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private trails: Trail[]; private ti = 0; private echo = new Map<Fighter, { i: number; a: Echo[] }>(); private sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private cracks: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[]; private ci = 0; private props: { m: THREE.Object3D; fn: (t: number, dt: number, m: THREE.Object3D) => boolean | void; l: number; t: number }[] = [];
  private words = new Map<string, THREE.Texture>(); private reelG: THREE.CylinderGeometry; private reelM: THREE.Material[]; private coinG = new THREE.CylinderGeometry(.24, .24, .05, 22); private soapG = new THREE.SphereGeometry(1, 10, 7); private coinM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc13a').multiplyScalar(1.7), fog: false, transparent: true }); private soapM = new THREE.MeshBasicMaterial({ color: '#bfeaff', fog: false, transparent: true, opacity: .6 });
  private a = new V(); private b = new V(); private c = new V(); private d = new V(); private mx = new THREE.Matrix4();

  constructor(private e: Engine, readonly scene: THREE.Scene) {
    const s = scene, arc = strip(40, i => i / 40), ring = strip(56, i => i / 56 * 6.2832), wedge = new THREE.BufferGeometry(), wp: number[] = [];
    for (let i = 0; i < 15; i++) { const a = (i + Math.random() * .55) / 15 * 6.283, l = i % 3 ? rnd(.5, .8) : rnd(.95, 1.15), w = i % 3 ? .055 : .13; wp.push(a, 0, l, a, -w, l, a, w, l); } wedge.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    // tapered crescent that sweeps along its arc
    this.slashes = new Pool(s, 18, arc, () => fxMat(BB + `uniform float a0,sweep,thick,sq;void main(){
 float h=min(1.,1.-pow(1.-min(1.,p*3.2),3.)),t=clamp((p-.3)/.7,0.,1.);t*=t;float u=mix(t,h,position.x);q=vec2(position.x,position.y);
 float a=a0+sweep*u,w=thick*pow(max(0.,sin(3.1416*pow(position.x,.62))),.8)*(1.-p*.55);float r=1.-w*position.y;
 gl_Position=bb(vec2(cos(a)*r,sin(a)*r*sq));}`, `uniform vec3 col,col2;uniform float p;varying vec2 q;void main(){
 float e=smoothstep(.0,.35,q.y);vec3 c=mix(vec3(1.5),mix(col,col2,smoothstep(.4,1.,q.y))*.8,e);gl_FragColor=vec4(c,(1.-smoothstep(.6,1.,p))*(.25+.65*q.x));}`, uni()));
    // big triangles thrown outward
    this.wedges = new Pool(s, 10, wedge, () => fxMat(BB + `void main(){float o=1.-pow(1.-min(1.,p*2.4),4.),k=smoothstep(.25,1.,p);
 bool tip=abs(position.y)<.001;float r=tip?mix(.05,position.z*1.02,k)*o:position.z*o*(1.+k*.25);float a=position.x+(tip?0.:position.y*(1.-k*.7));q=vec2(tip?0.:1.,position.z);gl_Position=bb(vec2(cos(a),sin(a))*r);}`,
      'uniform vec3 col,col2;uniform float p;varying vec2 q;void main(){gl_FragColor=vec4(mix(col2*.7,(q.y>.85?col:col2)*.85,q.x),(1.-smoothstep(.75,1.,p))*.95);}', uni()));
    this.rings = new Pool(s, 12, ring, () => fxMat(BB + 'uniform float thick,sq;void main(){float o=1.-pow(1.-p,3.);float r=o-thick*(1.-p)*(1.-p)*position.y*(1.+.35*sin(position.x*9.));q=position.xy;gl_Position=bb(vec2(cos(position.x)*r,sin(position.x)*r*sq));}',
      'uniform vec3 col;uniform float p;varying vec2 q;void main(){gl_FragColor=vec4(mix(vec3(1.3),col*.8,q.y),(1.-p)*(1.-q.y*.7)*.85);}', uni()));
    this.own.push(arc, ring, wedge); for (const p of [this.slashes, this.wedges, this.rings]) this.own.push(...p.a.map(m => m.material));
    // shards
    const N = this.N = matchMedia('(pointer:coarse)').matches ? 260 : 460, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, 0, .5, 0, -1, 0, 0, 1, 0, 0, -1, 0, 0, 0, -.5, 0], 3)); const sm = new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.shards = new THREE.InstancedMesh(sg, sm, N); this.shards.frustumCulled = false; this.shards.renderOrder = 21; s.add(this.shards); this.S = Array.from({ length: N }, () => ({ p: new V(), v: new V(), l: 0, m: 1, s: 0, g: 0, d: 0, st: 0, sp: 0, a: 0 })); for (let i = 0; i < N; i++) { this.shards.setMatrixAt(i, this.zero); this.shards.setColorAt(i, HOT.gold); } this.own.push(sg, sm, this.shards);
    this.trails = Array.from({ length: 6 }, () => new Trail(s)); this.trails.forEach(t => this.own.push(t.m.geometry, t.m.material));
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fxMat('void main(){gl_Position=vec4(position.xy,0.,1.);}', 'uniform float k;void main(){gl_FragColor=vec4(.0012,.0016,.004,k);}', { k: { value: 0 } }, { depthTest: false })); this.sheet.renderOrder = 6; this.sheet.frustumCulled = false; this.sheet.visible = false; s.add(this.sheet); this.own.push(this.sheet.geometry, this.sheet.material);
    const ct = tex(512, 512, (g, w) => { g.clearRect(0, 0, w, w); g.translate(256, 256); g.strokeStyle = '#05070c'; g.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = i / 17 * 6.28 + rnd(-.15, .15), r = 12, x = Math.cos(a) * r, y = Math.sin(a) * r; const L = rnd(120, 240); while (r < L) { r += rnd(14, 34); a += rnd(-.22, .22); const u = Math.cos(a) * r, v = Math.sin(a) * r; g.lineWidth = 11 * (1 - r / 260) + 1; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); if (Math.random() < .35) g.lineTo(u + rnd(-26, 26), v + rnd(-26, 26)); g.stroke(); x = u; y = v; } } }), cg = new THREE.PlaneGeometry(1, 1); this.own.push(ct, cg);
    this.cracks = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.y = .014; m.renderOrder = 4; m.visible = false; m.userData.t = 0; s.add(m); this.own.push(m.material); return m; });
    // props: a slot reel, coins and soap
    const rt = tex(512, 128, (g, w, h) => { g.fillStyle = '#fff1cf'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = '#d8362a'; g.font = `124px ${FONT}`; g.textAlign = 'center'; g.save(); g.translate(64 + i * 128, 64); g.rotate(-Math.PI / 2); g.fillText('7', 0, 44); g.restore(); g.fillStyle = '#c98a2a'; g.fillRect(i * 128, 0, 6, h); } });
    const cp = tex(256, 256, g => { const disc = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }; g.fillStyle = '#ffb52e'; g.fillRect(0, 0, 256, 256); disc(116, '#8e1c16'); disc(96, '#fff1cf'); g.fillStyle = '#d8362a'; g.font = `190px ${FONT}`; g.textAlign = 'center'; g.fillText('7', 128, 194); g.fillStyle = '#ffd76a'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(128 + Math.cos(i * .4488) * 106, 128 + Math.sin(i * .4488) * 106, 6, 0, 7); g.fill(); } }); cp.center.set(.5, .5); cp.rotation = Math.PI / 2;
    this.reelG = new THREE.CylinderGeometry(1, 1, 1.05, 28, 1); this.reelG.rotateX(Math.PI / 2); const lit = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.2, 1.2, 1.2), fog: false, transparent: true }), cap = lit(cp); this.reelM = [lit(rt), cap, cap]; this.own.push(rt, cp, this.reelG, this.reelM[0], cap, this.coinG, this.soapG, this.coinM, this.soapM);
  }
  get still() { return this.e.settings.reducedMotion; }
  /** reducedFlash: no full-screen impact frames or dimming blinks */ get calm() { return !!this.e.settings.reducedFlash; }
  /** camera shake multiplier from the settings */ get gain() { return shakeGain(this.e.settings); }
  get much() { return (.35 + .65 * this.e.settings.particles) * (this.still ? .34 : 1); }

  put(pool: Pool, pos: THREE.Vector3, o: PutOpt) { const m = pool.get(), u = m.material.uniforms; m.position.copy(pos); m.userData.t = -(o.wait || 0); m.userData.life = o.life || .35; u.p.value = 0; u.size.value = o.size || 1; u.ang.value = o.ang || 0; u.flat_.value = o.flat ? 1 : 0; u.flip.value = o.flip || 1; u.dz.value = pool === this.slashes ? .3 : -.55; u.col.value.copy(o.col || HOT.gold); u.col2.value.copy(o.col2 || o.col || HOT.fire); u.a0.value = o.a0 ?? -1; u.sweep.value = o.sweep ?? 3.6; u.thick.value = o.thick ?? .42; u.sq.value = o.sq ?? 1; return m; }
  shard(p: THREE.Vector3, v: THREE.Vector3, o: ShardOpt) { const i = this.si = (this.si + 1) % this.N, s = this.S[i]; s.p.copy(p); s.v.copy(v); s.l = s.m = o.life || .5; s.s = o.size || .06; s.g = o.g ?? 6; s.d = o.drag ?? 3; s.st = o.st ?? .05; s.a = rnd(0, 6); s.sp = o.sp || 0; this.shards.setColorAt(i, (Array.isArray(o.col) ? o.col[0] : o.col) || HOT.gold); this.shards.instanceColor!.needsUpdate = true; }
  burst(p: THREE.Vector3, n: number, o: ShardOpt = {}) { const d = o.dir || 0, w = o.wide ?? 6.283; n = Math.ceil(n * this.much); for (let i = 0; i < n; i++) { const a = d + rnd(-.5, .5) * w, v = rnd(.35, 1) * (o.v || 7); this.shard(p, this.d.set(Math.cos(a) * v, Math.sin(a) * v + (o.up || 0), rnd(-.4, .4) * v), { ...o, size: (o.size || .07) * rnd(.5, 1.5), life: (o.life || .5) * rnd(.6, 1.2), col: Array.isArray(o.col) ? o.col[i % o.col.length] : o.col }); } }
  trail(f: Fighter, j: Joint, col: THREE.Color, t: number, w?: number) { this.trails[this.ti = (this.ti + 1) % 6].go(f, j, col, t, w); }
  /** leaves a glowing copy of the fighter where they are now */
  after(f: Fighter, life = .28, op = .55, white?: unknown) {
    if (!this.after_ || f.ghost) return; let P = this.echo.get(f);
    if (!P) { const src = f.model.meshes.filter(m => /Cloth|Skin|Hair|Props|Bike|Mech|Gear|Barong|Slacks|Shoes|Hands/.test((m.material as THREE.Material).name)); P = { i: 0, a: Array.from({ length: this.N < 300 ? 4 : 7 }, () => { const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false }); return { mat, t: 0, l: 1, op: 1, m: src.map(from => { const still = new Frozen(from.skeleton.bones, from.skeleton.boneInverses), mesh = new THREE.SkinnedMesh(from.geometry, mat); mesh.bind(still, from.bindMatrix); mesh.bindMatrixInverse.identity(); mesh.matrixAutoUpdate = false; mesh.updateMatrixWorld = () => {}; mesh.userData.shared = true; mesh.visible = false; mesh.renderOrder = 9; mesh.frustumCulled = false; this.scene.add(mesh); return { mesh, from, still }; }) }; }) }; this.echo.set(f, P); }
    const e = P.a[P.i = (P.i + 1) % P.a.length]; e.t = e.l = life; e.op = op * .8; if (white) e.mat.color.set('#dff6ff'); else e.mat.color.copy(f.tones[0]).multiplyScalar(.6); for (const m of e.m) { m.still.take(m.from.skeleton); m.mesh.visible = true; }
  }
  crack(x: number, s: number) { const m = this.cracks[this.ci = (this.ci + 1) % 4]; m.position.x = x; m.rotation.z = rnd(0, 6); m.scale.setScalar(s); m.visible = true; m.material.opacity = .95; m.userData.t = 5; }

  add(m: THREE.Object3D, fn: (t: number, dt: number, m: any) => boolean | void, life: number) { this.scene.add(m); this.props.push({ m, fn, l: life, t: 0 }); }
  reel(s: number) { const m = new THREE.Mesh(this.reelG, this.reelM); m.scale.set(s, s, s * .8); m.renderOrder = 12; return m; }
  /** a soft round puff */
  puff() { if (!this.soft) { this.soft = tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); this.own.push(this.soft); } return this.soft; }
  bubble(text: string, s: number, col = '#fff6e2') {
    const key = text + col; let t = this.words.get(key); if (!t) { t = tex(512, 300, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = col; g.strokeStyle = '#1a1226'; g.lineWidth = 14; g.lineJoin = 'round'; g.beginPath(); g.ellipse(256, 130, 236, 112, 0, .75, 6.9); g.lineTo(150, 288); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#1a1226'; let f = 116; g.textAlign = 'center'; do g.font = `${f -= 4}px ${FONT}`; while (g.measureText(text).width > 390); g.fillText(text, 256, 130 + f * .36); }); this.words.set(key, t); this.own.push(t); }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, color: new THREE.Color(1.15, 1.15, 1.15) })); m.scale.set(s, s * .586, 1); m.renderOrder = 22; return m;
  }
  trapMesh(style?: Style) { const g = new THREE.Group(); if (style === 'coin') { const m = new THREE.Mesh(this.coinG, this.coinM); m.rotation.x = Math.PI / 2; m.position.y = .3; g.add(m); g.userData.spin = 1; } else for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(this.soapG, this.soapM), r = rnd(.08, .2); m.scale.set(r, r * .55, r); m.position.set(rnd(-.45, .45), .04, rnd(-.3, .35)); g.add(m); } g.traverse(o => { o.renderOrder = 8; }); return g; }

  /** dt is real time, d the fight's slowed time */
  tick(s: Director, dt: number, d: number) {
    const { e } = this, u = e.post.u, still = this.still, fx = e.settings.screenFx; this.slashes.tick(d); this.wedges.tick(d); this.rings.tick(d); this.fly(d); this.trails.forEach(t => t.tick(d, e.cam));
    for (const P of this.echo.values()) for (const q of P.a) if (q.t > 0) { q.t -= d; q.mat.opacity = Math.max(0, q.t / q.l) * q.op; if (q.t <= 0) q.m.forEach(m => { m.mesh.visible = false; }); }
    for (let i = this.props.length - 1; i >= 0; i--) { const q = this.props[i]; q.t += d; if (q.t >= q.l || q.fn(q.t, d, q.m) === false) this.drop(i); }
    for (const m of this.cracks) if (m.visible) { m.userData.t -= dt; m.material.opacity = Math.min(.95, m.userData.t * .6); if (m.userData.t <= 0) m.visible = false; }
    s.dimT -= dt; const dv = Math.max(this.dark, s.dimT > 0 ? s.dimV * (still ? .5 : 1) : 0), k = this.sheet.material.uniforms.k; k.value += (dv - k.value) * (1 - Math.exp(-dt * (s.impT > 0 ? 200 : dv ? 30 : 11))); this.sheet.visible = k.value > .01;
    s.zoom *= Math.exp(-dt * 9); u.zoom.value = still || !fx ? 0 : s.zoom; s.lineT -= dt; u.lines.value += ((s.lineT > 0 && fx && !still ? s.lineV * .55 : 0) - u.lines.value) * (1 - Math.exp(-dt * 22));
    s.impT -= dt; u.imp.value = s.impT > 0 && fx && !still && !this.calm ? 1 : 0; u.impRed.value = s.impT < .035 ? 1 : 0; this.shake *= Math.exp(-dt * 9); if (this.shake < .002) this.shake = 0; this.fov *= Math.exp(-dt * 7);
  }
  private fly(dt: number) {
    const { a, b, c, S, e, shards } = this; if (dt <= 0) return;
    for (let i = 0; i < this.N; i++) {
      const s = S[i]; if (s.l <= 0) continue; s.l -= dt; if (s.l <= 0) { shards.setMatrixAt(i, this.zero); continue; }
      s.v.y -= s.g * dt; s.v.multiplyScalar(Math.exp(-s.d * dt)); s.p.addScaledVector(s.v, dt); if (s.p.y < .03 && s.g > 0) { s.p.y = .03; s.v.y *= -.45; s.v.x *= .7; }
      const v = s.v.length(); s.a += s.sp * dt; if (s.sp) a.set(Math.cos(s.a), Math.sin(s.a), .3).normalize(); else a.copy(s.v).normalize(); c.copy(e.cam.position).sub(s.p).normalize(); b.crossVectors(c, a).normalize(); c.crossVectors(a, b);
      const k = Math.min(1, s.l / s.m * 1.6); this.mx.makeBasis(a.multiplyScalar(s.s * k * (1 + (s.sp ? 0 : v * s.st / .06 * .05))), b.multiplyScalar(s.s * k * .8), c).setPosition(s.p); shards.setMatrixAt(i, this.mx);
    } shards.instanceMatrix.needsUpdate = true;
  }
  private drop(i: number) { const [q] = this.props.splice(i, 1); this.scene.remove(q.m); if ((q.m as THREE.Sprite).isSprite) (q.m as THREE.Sprite).material.dispose(); }
  clear() { [this.slashes, this.wedges, this.rings].forEach(p => p.clear()); this.S.forEach((s, i) => { s.l = 0; this.shards.setMatrixAt(i, this.zero); }); this.shards.instanceMatrix.needsUpdate = true; this.trails.forEach(t => t.clear()); for (const P of this.echo.values()) for (const e of P.a) { e.t = 0; e.m.forEach(m => { m.mesh.visible = false; }); } while (this.props.length) this.drop(0); this.cracks.forEach(m => { m.visible = false; }); this.sheet.material.uniforms.k.value = this.dark; this.shake = this.fov = this.roll = 0; const u = this.e.post.u; u.zoom.value = u.lines.value = u.imp.value = u.impRed.value = 0; }
  dispose() { this.dark = 0; this.clear(); for (const p of [this.slashes, this.wedges, this.rings]) p.a.forEach(m => m.removeFromParent()); this.trails.forEach(t => t.m.removeFromParent()); this.cracks.forEach(m => m.removeFromParent()); this.shards.removeFromParent(); this.sheet.removeFromParent(); for (const P of this.echo.values()) for (const e of P.a) { e.mat.dispose(); e.m.forEach(m => { m.mesh.removeFromParent(); m.still.dispose(); }); } this.own.forEach(o => o.dispose()); this.things.dispose(); }
}
export type { Tones };

const PAL: Record<string,string[]>={tomas:['#ffb52e','#2ee0d0'],marites:['#a98aff','#7a4cff'],promptita:['#5fe4ff','#ffd24a'],hoardencia:['#ffb52e','#8a4a26'],mayor:['#ff5038','#ffb52e'],boy:['#ff8a2a','#ffd24a'],suga:['#ff7ac8','#ffd24a'],lola:['#2a7dff','#ff7ac8']};
const palCache=new Map<string,THREE.Color[]>();
export const shardPal=(who: string,fb: THREE.Color[])=>{const k=Object.keys(PAL).find(n=>who.includes(n));if(!k)return fb;let c=palCache.get(k);if(!c){c=PAL[k].map(h=>new THREE.Color(h).multiplyScalar(2));palCache.set(k,c)}return c};
/** one finishing accent in the winner's tones; `k` scales it (Suntukan uses less). Skipped under reduced motion. */
export function koAccent(fx: Fx, p: THREE.Vector3, pal: THREE.Color[], k = 1) {
  if (fx.still) return;
  for (let n = 0; n < 2; n++) fx.put(fx.wedges, p, { size: (3.6 + n * 1.4) * k, ang: n * .7, col: n ? HOT.white : pal[0], col2: pal[1] ?? pal[0], life: .45, wait: n * .06 });
  fx.put(fx.rings, p, { size: 4.4 * k, col: pal[0], life: .5, thick: .4 }); fx.burst(p, Math.round(26 * k), { v: 12, col: [pal[0], HOT.white, pal[1] ?? pal[0]], size: .09, life: .7, g: 2, drag: 2 });
}
/** parry: a crisp double ring and an X of slashes, tinted by the defender, unlike any hit */
export function parryBurst(fx: Fx, p: THREE.Vector3, pal: THREE.Color[], k = 1) {
  fx.put(fx.rings, p, { size: 2.6 * k, col: HOT.white, life: .4, thick: .5 }); fx.put(fx.rings, p, { size: 1.6 * k, col: pal[0], life: .3, thick: .6, wait: .05 });
  for (let n = 0; n < 2; n++) fx.put(fx.slashes, p, { size: 1.6 * k, ang: Math.PI / 4 + n * Math.PI / 2, a0: -1.4, sweep: 2.8, sq: .1, thick: .3, col: HOT.white, col2: pal[0], life: .2 });
}
