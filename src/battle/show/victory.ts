import * as THREE from 'three';
import { VICTORY } from './victoryThemes';
import type { Fighter } from './fighter';

/** What the victory picture adds round the winner: a painted emblem behind them, falling/rising bits, sparks, and (Lola) arcs of electricity.
 *  Everything is pooled and built once per battle: showing it again only repaints the emblem and respawns the pool, so rematches do not grow memory. */
export interface Cfg { particles: number; reducedMotion: boolean; reducedFlash: boolean }
type Kind = 'coin' | 'card' | 'pixel' | 'drop';
type Flow = 'rain' | 'fountain' | 'rise' | 'spray';
type Paint = (g: CanvasRenderingContext2D, s: number, p: string[]) => void;
interface Look { bit: Kind; size: number; flow: Flow; spark: Flow | ''; sparkSize: number; spin: number; arcs?: boolean; glitch?: boolean; ring?: boolean; paint: Paint }

const NP = 8, NB = 36, NS = 90, NA = 7, SEG = 7, S = 512;
const stripe = (g: CanvasRenderingContext2D, c1: string, c2: string, w = 46) => { for (let i = -S; i < S * 2; i += w * 2) { g.fillStyle = c1; g.beginPath(); g.moveTo(i, S); g.lineTo(i + w, S); g.lineTo(i + w + S, 0); g.lineTo(i + S, 0); g.fill(); } g.globalCompositeOperation = 'source-atop'; g.fillStyle = c2; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over'; };
const disc = (g: CanvasRenderingContext2D, r: number, fill: string, line = '', lw = 14) => { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = lw; g.strokeStyle = line; g.stroke(); } };
const txt = (g: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, c: string) => { g.font = `900 ${px}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };

const LOOK: Record<string, Look> = {
  // fan, speech bubbles: lavender petals drift down
  'marites': { bit: 'card', size: .13, flow: 'rain', spark: 'rise', sparkSize: .07, spin: 2, paint: (g, s, [a, b, c]) => {
    g.translate(S / 2, S * .85); for (let i = 0; i < 9; i++) { g.save(); g.rotate((i - 4) * .17); g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -300); g.quadraticCurveTo(0, -330, 34, -300); g.fill(); g.restore(); } disc(g, 0, ''); g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [x, y, r] of [[110, 110, 62], [402, 150, 48]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.3, r, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 10, y + r - 6); g.lineTo(x - 36, y + r + 34); g.lineTo(x + 26, y + r - 4); g.fill(); g.fillStyle = a; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(x + i * r * .5, y, 7, 0, 7); g.fill(); } } } },
  // shopping bag with a receipt tail
  'hoardencia': { bit: 'card', size: .17, flow: 'rain', spark: 'rise', sparkSize: .06, spin: 1.5, paint: (g, s, [a, b, c]) => {
    g.fillStyle = b; g.fillRect(110, 170, 292, 290); g.fillStyle = a; g.fillRect(110, 170, 292, 66); g.lineWidth = 16; g.strokeStyle = b; g.beginPath(); g.arc(200, 168, 46, Math.PI, 0); g.arc(312, 168, 46, Math.PI, 0); g.stroke(); txt(g, 'MINE', 256, 340, 92, a);
    g.fillStyle = c; g.fillRect(400, 80, 72, 300); for (let i = 0; i < 9; i++) g.fillRect(412, 100 + i * 30, 48 - (i % 3) * 14, 8); } },
  // three jackpot reels
  'suga-roll': { bit: 'coin', size: .17, flow: 'fountain', spark: 'rise', sparkSize: .08, spin: 7, paint: (g, s, [a, b, c]) => {
    for (let i = 0; i < 3; i++) { const x = 40 + i * 150; g.fillStyle = b; g.fillRect(x, 120, 132, 270); g.lineWidth = 14; g.strokeStyle = c; g.strokeRect(x, 120, 132, 270); txt(g, '7', x + 66, 258, 220, i === 1 ? c : a); } g.fillStyle = c; g.fillRect(20, 250, 472, 12); } },
  // hologram rings with scan lines, magenta offset
  'promptita': { bit: 'pixel', size: .065, flow: 'rise', spark: 'rise', sparkSize: .05, spin: 3, glitch: true, ring: true, paint: (g, s, [a, b, c]) => {
    g.globalAlpha = .9; disc(g, 200, '', c, 6); g.translate(8, 0); disc(g, 190, '', a, 12); disc(g, 130, '', a, 6); disc(g, 60, a + '55'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    g.fillStyle = a; for (let i = 0; i < 20; i++) g.fillRect(256 - 36, 80 + i * 18, 72 + (i % 5) * 8, 4); g.globalCompositeOperation = 'destination-out'; for (let y = 0; y < S; y += 8) g.fillRect(0, y, S, 3); g.globalCompositeOperation = 'source-over'; } },
  // hazard-stripe gear
  'boy-bakal': { bit: 'pixel', size: .06, flow: 'spray', spark: 'spray', sparkSize: .07, spin: 6, paint: (g, s, [a, b, c]) => {
    for (let i = 0; i < 14; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate(i / 14 * 6.283); g.fillStyle = b; g.fillRect(-26, -250, 52, 80); g.restore(); } disc(g, 205, b); disc(g, 158, c); stripe(g, a, c, 40); disc(g, 150, '', b, 8); disc(g, 52, b); disc(g, 28, '#1a1d22'); } },
  // wheel with spokes
  'lola-volta': { bit: 'coin', size: .12, flow: 'rise', spark: 'spray', sparkSize: .06, spin: 8, arcs: true, ring: true, paint: (g, s, [a, b, c]) => {
    disc(g, 220, '', a, 34); disc(g, 190, '', c, 6); for (let i = 0; i < 10; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate(i / 10 * 6.283); g.fillStyle = b; g.fillRect(-7, -180, 14, 180); g.restore(); } disc(g, 38, b); disc(g, 16, c); } },
  // campaign poster: gold-framed panel, star, barong zig-zag
  'mayor-bulsa': { bit: 'card', size: .2, flow: 'rain', spark: 'rise', sparkSize: .07, spin: 2.5, paint: (g, s, [a, b, c]) => {
    g.fillStyle = b; g.fillRect(70, 30, 372, 452); g.fillStyle = a; g.fillRect(90, 50, 332, 412); g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 48 : 112, t = i / 10 * 6.283 - 1.57; g.lineTo(256 + Math.cos(t) * r, 190 + Math.sin(t) * r); } g.fill();
    g.strokeStyle = b; g.lineWidth = 10; g.beginPath(); for (let x = 90; x <= 422; x += 28) g.lineTo(x, x % 56 ? 250 : 272); g.stroke(); txt(g, 'BULSA', 256, 356, 112, c); txt(g, 'PARA SA BAYAN', 256, 428, 30, b); } },
  // bottle cap, foam
  'tomas-tagay': { bit: 'drop', size: .1, flow: 'fountain', spark: 'rise', sparkSize: .07, spin: 3, paint: (g, s, [a, b, c]) => {
    for (let i = 0; i < 18; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate(i / 18 * 6.283); g.fillStyle = i % 2 ? b : a; g.beginPath(); g.arc(0, -208, 34, 0, 7); g.fill(); g.restore(); } disc(g, 190, a); disc(g, 150, b, c, 10); for (const [x, y, r] of [[200, 200, 30], [300, 260, 22], [230, 310, 16], [320, 170, 14]]) { g.fillStyle = c; g.globalAlpha = .75; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; } },
};

const kinds = (): Record<Kind, THREE.BufferGeometry> => ({ coin: new THREE.CylinderGeometry(.5, .5, .14, 12).rotateX(Math.PI / 2), card: new THREE.PlaneGeometry(1, .62), pixel: new THREE.BoxGeometry(1, 1, 1), drop: new THREE.IcosahedronGeometry(.5, 0) });
const _w = new THREE.Vector3(), _o = new THREE.Object3D(), _c = new THREE.Color(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();

export class Victory {
  readonly group = new THREE.Group(); on = false;
  private geos = kinds(); private canvas = document.createElement('canvas'); private map = new THREE.CanvasTexture(this.canvas); private emblem: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private bits: THREE.InstancedMesh; private pts: THREE.Points; private arcs: THREE.LineSegments; private arcA = new Float32Array(NA * SEG * 2 * 3);
  private bp = new Float32Array(NB * 3); private bv = new Float32Array(NB * 3); private bl = new Float32Array(NB); private bs = new Float32Array(NB * 3);
  private sp = new Float32Array(NS * 3); private sv = new Float32Array(NS * 3); private sl = new Float32Array(NS);
  private look: Look = LOOK['suga-roll']; private cix = [0, 2]; private cols: THREE.Color[] = []; private t = 0; private arcT = 0; private fade = 0; private enter = 0; private who: Fighter | null = null; private pal: THREE.Color[] = []; private glT = 0; private spin = 0; private puffs: THREE.Sprite[]; private glow: THREE.Sprite; private pa = new Float32Array(NP * 3); private pipe: THREE.Object3D | null = null; private bottle: THREE.Object3D | null = null;
  /** Tomas's toast: the clip has raised the bottle; a fountain of amber leaves its neck, using the pooled bits (no allocation) */
  private splash() { this.bottle!.getWorldPosition(_w); _w.sub(this.group.position); const x = _w.dot(_r), z = _w.dot(_f), n = Math.min(this.bits.count, 14); for (let i = 0; i < n; i++) { this.spawnBit(i, false); const h = i * 3; this.bp[h] = x; this.bp[h + 1] = _w.y; this.bp[h + 2] = z; this.bv[h] = (Math.random() - .5) * 1.6; this.bv[h + 1] = 2 + Math.random() * 2; this.bv[h + 2] = (Math.random() - .5) * .8; this.bl[i] = 2.2; } }
  constructor(private cfg: () => Cfg) {
    this.canvas.width = this.canvas.height = S; this.map.colorSpace = THREE.SRGBColorSpace;
    this.emblem = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false })); this.emblem.renderOrder = 8.6; this.emblem.frustumCulled = false;
    this.bits = new THREE.InstancedMesh(this.geos.card, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }), NB); this.bits.frustumCulled = false; this.bits.renderOrder = 22; this.bits.count = 0;
    for (let i = 0; i < NB; i++) this.bits.setColorAt(i, _c.set('#fff'));
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const g = dot.getContext('2d')!, q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(.45, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }
    this.dot = new THREE.CanvasTexture(dot);
    this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: this.dot, vertexColors: true, size: .08, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); this.pts.frustumCulled = false; this.pts.renderOrder = 23;
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(this.arcA, 3)); this.arcs = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: '#bff6ff', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); this.arcs.frustumCulled = false; this.arcs.renderOrder = 24; this.arcs.visible = false;
    const sm = (color: string, add: boolean) => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color, transparent: true, depthWrite: false, depthTest: false, opacity: 0, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.puffs = Array.from({ length: NP }, () => { const q = sm('#8c9098', false); q.renderOrder = 21; return q; }); this.glow = sm('#ff6a1a', true); this.glow.renderOrder = 25;
    this.group.add(this.emblem, this.bits, this.pts, this.arcs, ...this.puffs, this.glow); this.group.visible = false;
  }
  private dot: THREE.CanvasTexture;
  /** the effects for this winner; attaches to whatever holds the fighter */
  show(W: Fighter) {
    const id = W.who, th = VICTORY[id]; if (!th || !LOOK[id]) return; this.who = W; this.look = LOOK[id]; this.pal = th.palette.map(c => new THREE.Color(c)); this.cix = id === 'hoardencia' ? [2, 1] : [0, 2]; const pal = th.palette, lk = this.look;
    const g = this.canvas.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); lk.paint(g, S, pal); g.restore(); this.map.needsUpdate = true;
    this.bits.geometry = this.geos[lk.bit]; this.bits.count = 0; (this.pts.material as THREE.PointsMaterial).size = lk.sparkSize; this.arcs.visible = !!lk.arcs;
    this.t = this.fade = this.enter = this.spin = 0; this.arcT = 0; this.bl.fill(0); this.sl.fill(0); this.pipe = id === 'boy-bakal' ? W.model.root.getObjectByName('Pipe') ?? null : null; this.pa.fill(0); this.bottle = id === 'tomas-tagay' ? W.model.root.getObjectByName('Bottle') ?? null : null; this.group.visible = this.on = true; this.emblem.material.opacity = 0;
    const c = this.cfg(); for (let i = 0; i < NB; i++) { this.bl[i] = 0; } this.spawnAll(c, true);
    const p = W.root.parent; if (p && this.group.parent !== p) p.add(this.group);
  }
  hide() { this.on = this.group.visible = false; this.who = null; this.group.removeFromParent(); }
  private spawnBit(i: number, first: boolean) {
    const k = this.look, r = Math.random, side = r() < .5 ? -1 : 1, x = side * (.45 + r() * 1.25), z = -1.1 + r() * 1.2; let y: number, vx = 0, vy = 0, vz = 0;
    switch (k.flow) {
      case 'rain': y = first ? .3 + r() * 3.2 : 3.4 + r() * .6; vy = -(.5 + r() * .5); vx = (r() - .5) * .3; break;
      case 'fountain': y = 1.15; vy = 2.6 + r() * 2.2; vx = side * (.3 + r() * .9); vz = (r() - .4) * .6; break;
      case 'rise': y = first ? r() * 2.2 : .1; vy = .45 + r() * .6; vx = (r() - .5) * .3; break;
      case 'spray': y = .55 + r() * .3; vy = 1.2 + r() * 1.8; vx = side * (.9 + r() * 1.8); vz = r() * .8; break;
    }
    const h = i * 3; this.bp[h] = x; this.bp[h + 1] = y; this.bp[h + 2] = z; this.bv[h] = vx; this.bv[h + 1] = vy; this.bv[h + 2] = vz; this.bl[i] = 2.4 + r() * 2; this.bs[h] = (r() - .5) * k.spin; this.bs[h + 1] = (r() - .5) * k.spin; this.bs[h + 2] = r() * 6.28;
    const cl = this.pal, ix = this.cix; this.cols[i] = cl[ix[(r() * 2) | 0]];
  }
  private spawnSpark(i: number) {
    const k = this.look, r = Math.random, h = i * 3, a = r() * 6.283, c = this.pts.geometry.attributes.color as THREE.BufferAttribute, q = this.pal[this.cix[(r() * 2) | 0]]; this.sl[i] = 1 + r() * 1.4;
    if (k.spark === 'spray') { this.sp[h] = (r() - .5) * .5; this.sp[h + 1] = .45 + r() * .5; this.sp[h + 2] = .1; this.sv[h] = Math.cos(a) * (1 + r() * 2.2); this.sv[h + 1] = 1 + r() * 2.2; this.sv[h + 2] = Math.sin(a) * .8; }
    else { const R = .5 + r() * 1.1; this.sp[h] = Math.cos(a) * R; this.sp[h + 1] = r() * 1.8; this.sp[h + 2] = Math.sin(a) * R * .5 - .3; this.sv[h] = 0; this.sv[h + 1] = .25 + r() * .5; this.sv[h + 2] = 0; }
    c.setXYZ(i, q.r * 1.5, q.g * 1.5, q.b * 1.5); c.needsUpdate = true;
  }
  private spawnAll(c: Cfg, first: boolean) { const nb = Math.ceil(NB * c.particles * (c.reducedMotion ? .35 : 1)), ns = Math.ceil(NS * c.particles * (c.reducedMotion ? .3 : 1)); this.bits.count = nb; this.pts.geometry.setDrawRange(0, this.look.spark ? ns : 0); for (let i = 0; i < nb; i++) { this.spawnBit(i, first); if (first && this.look.flow !== 'rain' && this.look.flow !== 'rise') this.bl[i] = Math.random() * 1.2 + .01; } if (this.look.spark) for (let i = 0; i < ns; i++) { this.spawnSpark(i); this.sl[i] = Math.random() * 1.2; } }
  /** `cam` is where the picture is seen from: effects stay on the sides and behind the winner, never over the face */
  tick(dt: number, cam: THREE.Camera) {
    const W = this.who; if (!this.on || !W) return; const c = this.cfg(), k = this.look, still = c.reducedMotion, m = still ? .3 : 1, d = dt * m; this.t += dt; this.fade = Math.min(1, this.fade + dt * 2.2);
    this.group.position.set(W.root.position.x, 0, W.root.position.z); cam.matrixWorld.extractBasis(_r, _u, _f);   // camera right / up / back
    _r.y = 0; _r.normalize(); _f.y = 0; _f.normalize();
    // emblem: behind the winner, towards the picture's far side; Lola's wheel turns, Promptita's flickers, the others breathe
    const e = this.emblem; _w.set(W.root.position.x, 1.25, W.root.position.z); const k0 = (cam.position.distanceTo(_w) + .9) / cam.position.distanceTo(_w); e.position.copy(_w).sub(cam.position).multiplyScalar(k0).add(cam.position).sub(this.group.position);   /* straight behind the winner as the camera sees them */ e.quaternion.copy(cam.quaternion); const flick = k.glitch && !c.reducedFlash && !still ? (Math.sin(this.t * 40) > .82 ? .45 : 1) : 1;
    e.material.opacity = this.fade * (.62 + (still ? 0 : Math.sin(this.t * 2.2) * .06)) * flick; e.scale.setScalar(k0 * (1 + (still ? 0 : Math.sin(this.t * 1.7) * .02) + (1 - Math.min(1, this.t / .5)) * .25)); if (k.ring && !still) this.spin += dt * (k.arcs ? 1.4 : .35); e.rotateZ(this.spin);
    if (k.glitch && !c.reducedFlash && !still && (this.glT -= dt) <= 0) { this.glT = .25 + Math.random() * .6; this.map.offset.x = Math.random() < .4 ? (Math.random() - .5) * .05 : 0; }
    // bits
    const nb = this.bits.count, grav = k.flow === 'fountain' || k.flow === 'spray' ? 6.5 : 0; for (let i = 0; i < nb; i++) {
      const h = i * 3; this.bl[i] -= d; if (this.bl[i] <= 0 || this.bp[h + 1] < -.05) { this.spawnBit(i, false); }
      this.bv[h + 1] -= grav * d; this.bp[h] += this.bv[h] * d + (k.flow === 'rain' || k.flow === 'rise' ? Math.sin(this.t * 2 + i) * .004 : 0); this.bp[h + 1] += this.bv[h + 1] * d; this.bp[h + 2] += this.bv[h + 2] * d;
      const life = this.bl[i], sc = k.size * Math.min(1, life * 3, (3.6 - life + 1) * 3) * (k.bit === 'card' ? 1 : 1); _o.position.set(0, 0, 0).addScaledVector(_r, this.bp[h]).addScaledVector(_f, this.bp[h + 2]); _o.position.y = this.bp[h + 1];
      _o.rotation.set(this.t * this.bs[h] * 2 + i, this.t * this.bs[h + 1] * 2, this.bs[h + 2] + this.t * this.bs[h] * (k.bit === 'card' ? .8 : 1)); _o.scale.setScalar(Math.max(.001, sc) * (k.bit === 'card' ? (k.size > .15 ? 1.6 : 1.2) : 1)); _o.updateMatrix(); this.bits.setMatrixAt(i, _o.matrix); this.bits.setColorAt(i, this.cols[i] ?? _c.set('#fff'));
    }
    this.bits.instanceMatrix.needsUpdate = true; if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
    // Boy Bakal: smoke curling off the hot pipe and the pipe itself glowing (pooled sprites, no allocation)
    const hot = !!this.pipe, q = this.cfg().particles * (still ? .4 : 1); for (let i = 0; i < NP; i++) { const sp = this.puffs[i], h = i * 3; sp.visible = hot && q > .05 && i < Math.ceil(NP * q); if (!sp.visible) continue; this.pa[h] += d / 3.2; if (this.pa[h] >= 1 || this.pa[h] === 0) { this.pa[h] = (i / NP) * .01 + (this.pa[h] === 0 ? i / NP : 0); this.pa[h + 1] = (Math.random() - .5) * .9; this.pa[h + 2] = (Math.random() - .5) * .5; }
      const a = this.pa[h]; _o.position.set(0, 0, 0).addScaledVector(_r, this.pa[h + 1] + Math.sin(a * 6 + i) * .08).addScaledVector(_f, this.pa[h + 2]); _o.position.y = .5 + a * 2.2; sp.position.copy(_o.position); sp.scale.setScalar(.35 + a * 1.2); (sp.material as THREE.SpriteMaterial).opacity = this.fade * .3 * Math.sin(Math.PI * a); }
    this.glow.visible = hot && !!this.pipe; if (this.pipe) { this.pipe.getWorldPosition(_w); this.glow.position.copy(_w).sub(this.group.position); this.glow.scale.setScalar(.7 + (still || c.reducedFlash ? 0 : Math.sin(this.t * 3) * .12)); (this.glow.material as THREE.SpriteMaterial).opacity = this.fade * (c.reducedFlash ? .45 : .6 + (still ? 0 : Math.sin(this.t * 3) * .2)); }
    // sparks
    const ns = this.pts.geometry.drawRange.count, A = this.pts.geometry.attributes.position as THREE.BufferAttribute, g = k.spark === 'spray' ? 5 : 0; for (let i = 0; i < ns; i++) {
      const h = i * 3; this.sl[i] -= d; if (this.sl[i] <= 0) this.spawnSpark(i); this.sv[h + 1] -= g * d; const wx = this.sv[h], wz = this.sv[h + 2];
      this.sp[h] += wx * d; this.sp[h + 1] += this.sv[h + 1] * d; this.sp[h + 2] += wz * d;
    }
    // positions are in the winner's local space but relative to the camera's right/front: rotate into the world once per tick
    if (ns) { const P = A.array as Float32Array; for (let i = 0; i < ns; i++) { const h = i * 3, x = this.sp[h], z = this.sp[h + 2]; P[h] = _r.x * x + _f.x * z; P[h + 1] = this.sp[h + 1]; P[h + 2] = _r.z * x + _f.z * z; } A.needsUpdate = true; }
    (this.pts.material as THREE.PointsMaterial).opacity = this.fade;
    // arcs: a few jagged bolts that jump every ~90 ms (steady when flashes are reduced)
    if (this.arcs.visible && !still) { this.arcT -= dt; if (this.arcT <= 0) { this.arcT = c.reducedFlash ? .5 : .09; const P = this.arcA; for (let a = 0; a < NA; a++) { let x = Math.cos(a * 0.9 + this.t * .3) * .9, y = .4 + Math.random() * 1.6, z = -.3; const tx = x + (Math.random() - .5) * 1.8, ty = y + (Math.random() - .5) * 1.6; for (let s = 0; s < SEG; s++) { const o = (a * SEG + s) * 6, f = (s + 1) / SEG, nx = x + (tx - x) / (SEG - s) + (Math.random() - .5) * .22, ny = y + (ty - y) / (SEG - s) + (Math.random() - .5) * .22; P[o] = _r.x * x + _f.x * z; P[o + 1] = y; P[o + 2] = _r.z * x + _f.z * z; P[o + 3] = _r.x * nx + _f.x * z; P[o + 4] = ny; P[o + 5] = _r.z * nx + _f.z * z; x = nx; y = ny; void f; } } (this.arcs.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; } (this.arcs.material as THREE.LineBasicMaterial).opacity = this.fade * (c.reducedFlash ? .5 : .9); }
    // the winner's own motion: the clip has played to its peak; from here it creeps on, so the pose lives instead of freezing
    if (!this.settled && this.t >= this.peak) { this.settled = true; if (this.bottle && !still) this.splash(); W.model.pace(still ? 0 : .12); }
  }
  /** the clip's own length to its peak, set by the caller that starts the pose */
  peak = .5; private settled = false;
  arm(peak: number) { this.peak = peak; this.settled = false; }
  dispose() { this.hide(); Object.values(this.geos).forEach(g => g.dispose()); this.map.dispose(); this.dot.dispose(); this.emblem.geometry.dispose(); this.emblem.material.dispose(); (this.bits.material as THREE.Material).dispose(); this.bits.dispose(); this.pts.geometry.dispose(); (this.pts.material as THREE.Material).dispose(); this.puffs.forEach(q => q.material.dispose()); this.glow.material.dispose(); this.arcs.geometry.dispose(); (this.arcs.material as THREE.Material).dispose(); }
}
