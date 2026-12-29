import * as THREE from 'three';
import { rng, tex } from '../../../paint';
import { face } from '../../../sheets';
import { Batch } from './batch';
import type { StageHost } from '../types';

/** Original storefront / sign art: a rounded plate with big type, optional sub line and a painted border. */
export function signTex(text: string, sub: string | undefined, bg: string, fg: string, o: { w?: number; h?: number; border?: string; weight?: number; stripe?: string; glow?: boolean } = {}) {
  const w = o.w ?? 512, h = o.h ?? 192, f = face();
  return tex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(0, h * .84, w, h * .16); }
    g.strokeStyle = o.border ?? fg; g.lineWidth = h * .035; g.strokeRect(h * .06, h * .06, w - h * .12, h - h * .12); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = h * (sub ? .46 : .6); do g.font = `${o.weight ?? 400} ${px}px ${f}`; while (g.measureText(text).width > w * .86 && (px -= 3) > 10); g.fillText(text, w / 2, h * (sub ? .4 : .5));
    if (sub) { let sp = h * .2; do g.font = `400 ${sp}px ${f}`; while (g.measureText(sub).width > w * .82 && (sp -= 2) > 8); g.fillText(sub, w / 2, h * .74); }
  });
}
/** a flat textured quad; `lit` makes it unlit (self-glowing) and on the glow layer is the caller's choice */
export function plate(host: StageHost, map: THREE.Texture, w: number, h: number, at: [number, number, number], ry = 0, k = 1.15) {
  const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), side: THREE.DoubleSide }), p = new THREE.Mesh(g, m); p.position.set(...at); p.rotation.y = ry; host.own.push(g, m, map); return p;
}

type Look = { shirt: string; pants: string; skin: string; hair: string };
const SKINS = ['#c8946a', '#b07c58', '#d9a67c', '#9c6a48', '#e0b690'], SHIRTS = ['#c8372c', '#2f6fa8', '#e0a030', '#3f8a5a', '#d8d2c0', '#8a3a6a', '#2a2f38', '#e8e4da', '#d86a4a', '#5a7a94'], PANTS = ['#2a3a58', '#3a3a40', '#5a4a3c', '#202228', '#4a5a6a'], HAIR = ['#14100e', '#201814', '#3a2a1c', '#0c0a0a'];
export const looks = (R: () => number): Look => ({ shirt: SHIRTS[Math.floor(R() * SHIRTS.length)], pants: PANTS[Math.floor(R() * PANTS.length)], skin: SKINS[Math.floor(R() * SKINS.length)], hair: HAIR[Math.floor(R() * HAIR.length)] });
/** a low-poly onlooker, 1.65 m tall; `pose`: 0 standing, 1 sitting (seat height .45), 2 arms up cheering */
export function person(b: Batch, x: number, z: number, ry: number, l: Look, pose = 0, s = 1) {
  const c = Math.cos(ry), sn = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * sn, ly, z - lx * sn + lz * c], o = { ry, jit: .1 };
  const hip = pose === 1 ? .5 * s : .8 * s, tor = .58 * s;
  if (pose === 1) { b.box(...P(-.1, .26, .22), .17, .17, .5, l.pants, { ry, r: .04 }); b.box(...P(.1, .26, .22), .17, .17, .5, l.pants, { ry, r: .04 }); b.box(...P(-.1, .24, .5), .13, .5, .13, l.pants, { ry }); b.box(...P(.1, .24, .5), .13, .5, .13, l.pants, { ry }); }
  else { b.box(...P(-.1, hip / 2, 0), .19, hip, .2, l.pants, { ry, r: .05 }); b.box(...P(.1, hip / 2, 0), .19, hip, .2, l.pants, { ry, r: .05 }); }
  b.box(...P(0, hip + tor / 2, 0), .46 * s, tor, .28 * s, l.shirt, { ry, r: .1, jit: .1 });
  const up = pose === 2;
  for (const sd of [-1, 1]) { if (up) b.box(...P(sd * .26, hip + tor + .12, .02), .1, .52, .1, l.skin, { ry, rz: sd * .3 }); else b.box(...P(sd * .25, hip + tor * .5, 0), .09, tor * .85, .1, l.shirt, { ry, rz: sd * .06 }); }
  b.ball(...P(0, hip + tor + .2 * s, 0), .15 * s, l.skin, { ...o, seg: 8 }); b.ball(...P(0, hip + tor + .21 * s, -.02), .155 * s, l.hair, { ...o, seg: 6, sy: .8 });
}
/** a crowd cluster of n people facing `ry` (toward the fight), one merged mesh in a group the stage can hop on hits */
export function crowd(host: StageHost, seed: number, spots: [number, number][], ry: (x: number, z: number) => number, cheer = .3) {
  const R = rng(seed), b = new Batch(seed); for (const [x, z] of spots) person(b, x, z, ry(x, z) + (R() - .5) * .5, looks(R), R() < cheer ? 2 : 0, .92 + R() * .16); const g = b.mesh(host); g.userData.crowd = true; host.jump.push(g); return g;
}

/** bevelled bench */
export function bench(b: Batch, x: number, z: number, ry = 0, col = '#8a6a4a') { const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  b.box(...P(0, .46, 0), 1.7, .07, .46, col, { ry, r: .02 }); b.box(...P(0, .75, -.2), 1.7, .4, .06, col, { ry, r: .02, rx: -.15 }); for (const sd of [-.75, .75]) b.box(...P(sd, .22, 0), .08, .44, .42, '#2a2c30', { ry }); }
export function chair(b: Batch, x: number, z: number, ry: number, col: string) { const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  b.box(...P(0, .44, 0), .44, .05, .44, col, { ry, r: .02 }); b.box(...P(0, .72, -.2), .42, .4, .05, col, { ry, r: .02 }); for (const [a, d] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) b.cyl(...P(a, .21, d), .018, .018, .42, '#2c2e34', { seg: 5 }); }
export function table(b: Batch, x: number, z: number, col: string, r = .42) { b.cyl(x, .72, z, r, r, .045, col, { seg: 10 }); b.cyl(x, .36, z, .035, .05, .72, '#2c2e34', { seg: 6 }); b.cyl(x, .02, z, .22, .22, .04, '#2c2e34', { seg: 8 }); }
export function cone(b: Batch, x: number, z: number) { b.cyl(x, .3, z, .04, .15, .6, '#e86a2a', { seg: 8 }); b.cyl(x, .34, z, .06, .095, .08, '#f4f0e6', { seg: 8 }); b.box(x, .02, z, .34, .04, .34, '#222428'); }
/** pedestrian barrier: a framed gate with painted stripes */
export function barrier(b: Batch, x: number, z: number, ry: number, w = 2, c1 = '#2f6fa8', c2 = '#e8e4da') { const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  b.box(...P(0, .96, 0), w, .05, .05, '#9aa2aa', { ry }); b.box(...P(0, .45, 0), w, .05, .05, '#9aa2aa', { ry }); for (let i = 0; i < 7; i++) b.box(...P(-w / 2 + .1 + i * (w - .2) / 6, .7, 0), .05, .5, .03, i % 2 ? c1 : c2, { ry }); for (const sd of [-1, 1]) { b.box(...P(sd * (w / 2 - .02), .5, 0), .05, 1, .05, '#9aa2aa', { ry }); b.box(...P(sd * (w / 2 - .02), .02, 0), .05, .04, .55, '#9aa2aa', { ry }); } }
export function bicycle(b: Batch, x: number, z: number, ry: number, col: string) { const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  for (const d of [-.55, .55]) b.cyl(...P(0, .33, d), .33, .33, .05, '#16181c', { ry, rx: 0, rz: 0, seg: 12 }); b.box(...P(0, .6, 0), .05, .05, 1.1, col, { ry, rx: .0 }); b.box(...P(0, .75, -.3), .05, .4, .05, col, { ry }); b.box(...P(0, .95, .52), .5, .04, .04, '#1a1c20', { ry }); b.box(...P(0, .84, -.34), .1, .04, .22, '#1a1c20', { ry }); }
export function lampPost(b: Batch, x: number, z: number, h: number, arm: number, ry: number, glow: string, rim = '#3f464e', k = 2) { const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  b.cyl(x, h / 2, z, .05, .08, h, rim, { seg: 8 }); b.cyl(x, .18, z, .14, .16, .36, rim, { seg: 8 }); b.box(...P(0, h, arm / 2), .06, .06, arm, rim, { ry }); b.box(...P(0, h - .02, arm), .5, .08, .22, '#2a2e34', { ry, r: .03 }); b.lamp(...P(0, h - .08, arm), .42, .04, .16, glow, k, { ry }); }
export function person2(b: Batch, x: number, z: number, ry: number, R: () => number, pose = 0) { person(b, x, z, ry, looks(R), pose); }

/** Jeepney, local +x forward, 6.2 m long. Painted, ornamented, with a lit route sign on the roof front. */
export function jeepney(b: Batch, x: number, z: number, ry: number, body: string, trim: string, sign = '#ffb040', glowK = 2) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c], o = { ry };
  b.box(...P(-.4, .78, 0), 4.3, .9, 1.9, body, { ...o, r: .08 }); b.box(...P(2.2, .66, 0), 1.7, .7, 1.8, body, { ...o, r: .08 }); b.box(...P(2.3, 1.06, 0), 1.3, .08, 1.7, trim, o);
  b.box(...P(-.4, 1.28, 0), 4.2, .1, 2.0, trim, { ...o, r: .03 }); b.box(...P(-.4, 1.62, 0), 4.1, .6, 1.84, '#1c2430', { ...o, ao: .1 }); for (const sd of [-1.02, 1.02]) b.box(...P(-.4, 1.62, sd), 4.1, .58, .04, '#334860', o);
  b.box(...P(-.4, 2.0, 0), 4.3, .12, 2.1, body, { ...o, r: .05 }); b.box(...P(-.4, 2.12, 0), 4.0, .1, 1.6, trim, { ...o, r: .03 }); for (let i = 0; i < 4; i++) b.box(...P(-1.9 + i * 1.12, 2.22, 0), .06, .12, 1.5, '#2a2e34', o);
  b.box(...P(-.4, .78, 1.0), 4.3, .1, .03, trim, o); b.box(...P(-.4, .78, -1.0), 4.3, .1, .03, trim, o); b.box(...P(-.4, .5, 1.0), 4.3, .06, .03, '#e8e4da', o); b.box(...P(-.4, .5, -1.0), 4.3, .06, .03, '#e8e4da', o);
  b.box(...P(3.12, .56, 0), .1, .5, 1.5, '#b8bec6', { ...o, r: .03 }); b.box(...P(3.2, .28, 0), .14, .12, 1.9, '#b8bec6', { ...o, r: .04 }); b.cyl(...P(3.1, .98, 0), .05, .05, .3, trim, { ...o, seg: 5 }); b.ball(...P(3.1, 1.2, 0), .09, '#e8d080', { seg: 6 });
  b.box(...P(1.7, 1.55, 0), .08, .6, 1.8, '#2a3a50', { ...o, rz: -.35 }); b.lamp(...P(3.1, .78, .6), .1, .18, .26, '#fff0c8', 2.4, o); b.lamp(...P(3.1, .78, -.6), .1, .18, .26, '#fff0c8', 2.4, o); b.lamp(...P(-2.55, .8, .7), .06, .14, .3, '#ff3a2a', 1.8, o); b.lamp(...P(-2.55, .8, -.7), .06, .14, .3, '#ff3a2a', 1.8, o);
  b.lamp(...P(2.0, 2.35, 0), .06, .24, 1.1, sign, glowK, o);
  for (const [wx, wz] of [[1.9, 1], [1.9, -1], [-1.9, 1], [-1.9, -1]] as const) b.cyl(...P(wx, .38, wz * .98), .38, .38, .25, '#14161a', { ...o, rx: Math.PI / 2, seg: 10 });
}
/** Tricycle (motorbike + sidecar), local +x forward, 2.6 m long. */
export function trike(b: Batch, x: number, z: number, ry: number, body: string, trim = '#e8e4da') {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c], o = { ry };
  b.box(...P(-.25, .6, .7), 1.5, .55, .78, body, { ...o, r: .12 }); b.box(...P(-.25, 1.16, .7), 1.4, .08, .95, trim, { ...o, r: .03 }); for (const [px, pz] of [[-.9, .35], [-.9, 1.05], [.35, .35], [.35, 1.05]] as const) b.box(...P(px, .95, pz), .04, .7, .04, '#2a2e34', o); b.box(...P(1.0, .5, -.1), .8, .22, .22, '#2a2e34', { ...o, r: .05 }); b.box(...P(.9, .85, -.1), .5, .3, .3, body, { ...o, r: .06 }); b.box(...P(.7, 1.08, -.1), .1, .06, .6, '#1a1c20', o); b.lamp(...P(1.2, .8, -.1), .08, .16, .2, '#fff0c8', 2.2, o);
  for (const [wx, wz] of [[1.1, -.1], [-.7, .0], [-.7, 1.3]] as const) b.cyl(...P(wx, .3, wz), .3, .3, .12, '#14161a', { ...o, rx: Math.PI / 2, seg: 10 });
}
export function palmTrunk(b: Batch, x: number, z: number, h: number, lean: number, R: () => number) {
  const segs = 6; let px = x, pz = z; for (let i = 0; i < segs; i++) { const y0 = (i / segs) * h, hh = h / segs, t = i / segs, nx = lean * (t * t) * h * .1, nz = lean * .3 * t * h * .05; b.cyl(x + nx, y0 + hh / 2, z + nz, .18 - t * .06 * 0 - (i + 1) * .01, .2 - i * .012, hh + .05, i % 2 ? '#7a6a58' : '#8a7a66', { seg: 7, ao: .4, jit: .08, rz: -lean * .06 }); px = x + nx; pz = z + nz; }
  void R; return [px, h, pz] as const;
}
/** a pinnate palm frond painted on a canvas (alpha-tested), long and arching */
function frondTex() {
  return tex(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.lineWidth = 2.4;
    for (let i = 3; i < 60; i++) { const x = i * w / 62, L = h * .5 * Math.sin(Math.PI * Math.min(1, i / 62 * 1.15)) * (1 - i / 140); for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 5, h / 2 + sd * L * .7, x + 14, h / 2 + sd * L); g.stroke(); } }
  });
}
/** Palm crowns: every frond is an instance of one arched leaf; they sway in the wind and flutter harder on a hit. */
export class Palms {
  private mesh: THREE.InstancedMesh; private fr: { x: number; y: number; z: number; a: number; tilt: number; len: number; ph: number }[] = []; private o = new THREE.Object3D();
  constructor(host: StageHost, crowns: readonly (readonly [number, number, number])[], seed = 3, col = '#2c5a38') {
    const R = rng(seed), g = new THREE.PlaneGeometry(1, 1, 8, 1), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + .5; pos.setXYZ(i, u * 3.4, -u * u * 1.5, pos.getY(i) * 1.3); }
    g.computeVertexNormals(); const map = frondTex(), m = new THREE.MeshBasicMaterial({ map, color: col, alphaTest: .45, side: THREE.DoubleSide, fog: true }), n = crowns.length * 12;
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false; host.scene.add(this.mesh); host.own.push(g, m, map, this.mesh);
    for (const [x, y, z] of crowns) for (let i = 0; i < 12; i++) this.fr.push({ x, y, z, a: i / 12 * Math.PI * 2 + R() * .3, tilt: .25 - R() * .5, len: .85 + R() * .4, ph: R() * 6 });
  }
  update(t: number, wind: number, hit: number) {
    const o = this.o; this.fr.forEach((f, i) => { const sw = Math.sin(t * 1.4 + f.ph) * .07 * wind + Math.sin(t * 7.3 + f.ph * 3) * .12 * hit; o.position.set(f.x, f.y, f.z); o.rotation.set(0, f.a + sw * .4, f.tilt + sw, 'YZX'); o.scale.setScalar(f.len); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }); this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** A cloth flag on a pole that ripples. */
export function flag(host: StageHost, x: number, y: number, z: number, cols: [string, string, string], w = 1.1, h = .7) {
  const g = new THREE.PlaneGeometry(w, h, 8, 3).translate(w / 2, 0, 0), base = g.attributes.position.array.slice() as Float32Array, pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3), c = new THREE.Color(); for (let i = 0; i < pos.count; i++) { const u = (base[i * 3] / w), v = base[i * 3 + 1] / h; if (u < .4 && Math.abs(v) < .5 - u * 1.25 + .02) c.set('#f4f0e6'); else c.set(v > 0 ? cols[0] : cols[1]); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); host.scene.add(mesh); host.own.push(g, m);
  return (t: number, k = 1) => { for (let i = 0; i < pos.count; i++) { const u = base[i * 3] / w; pos.setZ(i, Math.sin(t * 4 + u * 7) * .09 * u * k + Math.sin(t * 2.3 + u * 3) * .06 * u * k); } pos.needsUpdate = true; };
}
/** Draping cables: catenary lines whose sag breathes slowly (and shakes on a hit). One LineSegments draw. */
export class Wires {
  readonly lines: THREE.LineSegments; private pos: THREE.BufferAttribute; private defs: { a: THREE.Vector3; b: THREE.Vector3; sag: number; ph: number }[] = []; private N = 10;
  constructor(host: StageHost, list: { a: [number, number, number]; b: [number, number, number]; sag?: number }[], color = '#14181e') {
    for (const w of list) this.defs.push({ a: new THREE.Vector3(...w.a), b: new THREE.Vector3(...w.b), sag: w.sag ?? .5, ph: Math.random() * 6 });
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(list.length * this.N * 6), 3); g.setAttribute('position', this.pos); const m = new THREE.LineBasicMaterial({ color }); this.lines = new THREE.LineSegments(g, m); this.lines.frustumCulled = false; host.scene.add(this.lines); host.own.push(g, m); this.update(0, 0);
  }
  update(t: number, shake: number) {
    const a = this.pos.array as Float32Array, N = this.N; let k = 0; this.defs.forEach(d => { const sag = d.sag * (1 + Math.sin(t * .6 + d.ph) * .08 + Math.sin(t * 9 + d.ph) * .12 * shake), p = (i: number, out: number) => { const u = i / N, y = d.a.y + (d.b.y - d.a.y) * u - Math.sin(u * Math.PI) * sag; a[out] = d.a.x + (d.b.x - d.a.x) * u; a[out + 1] = y; a[out + 2] = d.a.z + (d.b.z - d.a.z) * u + Math.sin(t * 1.1 + d.ph + u * 4) * .03; }; for (let i = 0; i < N; i++) { p(i, k); p(i + 1, k + 3); k += 6; } }); this.pos.needsUpdate = true;
  }
}
