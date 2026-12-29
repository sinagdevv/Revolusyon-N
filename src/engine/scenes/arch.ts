import * as THREE from 'three';
import type { Engine } from '../engine';
import { paint, rng, tex } from '../paint';
import { face, fit } from '../sheets';
import type { Barangay } from './barangay';
import { lamp } from './set';

/** where the arch stands: across the street to the right of the café, at x, with the middle of its opening at z */
export const ARCH = { x: 15, z: 6.4, w: 6.8, h: 4.3 };
/**
 * The welcome arch between the street and the barangay. Its opening is a window: the real barangay is drawn into it from where the
 * viewer stands, so walking under it is the way in and no cut is needed. The street's +x is the barangay's -z.
 */
export class Arch {
  readonly root = new THREE.Group(); private own: { dispose(): void }[] = []; private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }); private cam = new THREE.PerspectiveCamera(); private size = new THREE.Vector2(); private v = new THREE.Vector3(); private d = new THREE.Vector3();
  private u = { t: { value: this.rt.texture }, res: { value: new THREE.Vector2(1, 1) }, on: { value: 0 } };
  constructor() {
    const { x, z, w, h } = ARCH, r = this.root, own = this.own; r.position.set(x, 0, z); r.rotation.y = -Math.PI / 2;   // faces the café: its left is the far side of the street
    const hole = new THREE.PlaneGeometry(w, h + .04).translate(0, h / 2 - .02, 0), hm = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec2 res;uniform float on;varying vec2 vUv;void main(){vec3 dark=mix(vec3(.16,.07,.03),vec3(.012,.03,.04),smoothstep(0.,.8,length((vUv-vec2(.5,.25))*vec2(1.2,1.))));gl_FragColor=vec4(on>.5?texture2D(t,gl_FragCoord.xy/res).rgb:dark,1.);}' });
    r.add(new THREE.Mesh(hole, hm)); own.push(hole, hm, this.rt);
    const box = (a: number, b: number, c: number, sx: number, sy: number, sz: number, m: THREE.Material) => { const g = new THREE.BoxGeometry(sx, sy, sz), o = new THREE.Mesh(g, m); o.position.set(a, b, c); o.castShadow = o.receiveShadow = true; own.push(g); r.add(o); return o; };
    const mat = (o: THREE.MeshStandardMaterialParameters) => { const m = paint({ roughness: .85, ...o }); own.push(m); return m; };
    // hollow-block walls close the street either side, under a strip of rusty roofing
    const R = rng(17), block = tex(512, 420, (g, W, H) => { g.fillStyle = '#6d6a62'; g.fillRect(0, 0, W, H); const bw = W / 7, bh = H / 12; for (let j = 0; j < 12; j++) for (let i = -1; i < 8; i++) { const k = 92 + R() * 34; g.fillStyle = `rgb(${k + 8},${k + 3},${k - 8})`; g.fillRect((i + (j % 2) / 2) * bw + 2, j * bh + 2, bw - 4, bh - 4); } g.fillStyle = 'rgba(20,30,34,.35)'; for (let i = 0; i < 26; i++) g.fillRect(R() * W, R() * H * .5, 3 + R() * 9, 60 + R() * 200);
      for (const [px, py, c] of [[60, 120, '#d8b04a'], [250, 90, '#c8503a'], [372, 150, '#4fa39a']] as const) { g.save(); g.translate(px, py); g.rotate(R() * .12 - .06); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 92, 124); g.fillStyle = c; g.fillRect(7, 7, 78, 62); g.fillStyle = '#2a2f33'; for (let i = 0; i < 4; i++) g.fillRect(9, 80 + i * 10, 40 + R() * 34, 4); g.restore(); } }); own.push(block);
    const wall = mat({ map: block }), rust = mat({ color: '#8a4a30' }), blue = mat({ color: '#2f5f9a' }), white = mat({ color: '#e8dfca' }), red = mat({ color: '#b83a30' }), dark = mat({ color: '#1a2024' });
    for (const s of [-1, 1]) {
      const a = s * (w / 2 + 2.2); box(a, 1.75, -.1, 4.2, 3.5, .3, wall); for (let i = 0; i < 14; i++) box(a - 2 + i * .31, 3.6 + (i % 3) * .05, .02, .3, .55, .1, rust);
      const p = s * (w / 2 + .3); box(p, .5, .1, .86, 1, .86, blue); box(p, 2.75, .1, .62, 3.5, .62, white); box(p, 1.12, .1, .74, .24, .74, red); box(p, 4.4, .1, .8, .24, .8, red);
    }
    // the board: painted plywood in a frame, lit by bulbs along its edges
    const W = w + 2.2, H = 1.7, y = h + .22 + H / 2, sign = tex(1536, 290, (g, cw, ch) => {
      g.fillStyle = '#1d3f78'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#c23a2e'; g.fillRect(0, ch - 46, cw, 46); g.fillStyle = '#f0b03c'; g.fillRect(0, ch - 54, cw, 8); g.save(); g.translate(cw / 2, ch - 40); g.globalAlpha = .16; g.fillStyle = '#ffd98a'; for (let i = 0; i < 17; i++) { g.rotate(i ? .19 : -1.52); g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -900); g.lineTo(34, -900); g.fill(); } g.restore();
      g.textAlign = 'center'; g.textBaseline = 'middle'; const f = (px: number) => `${px}px ${face()}`; g.fillStyle = '#ffe2a0'; fit(g, 'MALIGAYANG PAGDATING SA', f, 58, cw * .7); g.fillText('MALIGAYANG PAGDATING SA', cw / 2, 46); fit(g, 'BARANGAY REVOLUSYON', f, 176, cw * .84); g.fillStyle = '#0c1a33'; g.fillText('BARANGAY REVOLUSYON', cw / 2 + 7, 160); g.fillStyle = '#fff6e2'; g.fillText('BARANGAY REVOLUSYON', cw / 2, 153);
    }); own.push(sign);
    box(0, y, .02, W + .24, H + .24, .22, dark); box(0, h + .1, .1, w + 1.2, .22, .5, white); const board = box(0, y, .16, W, H, .06, dark), fg = new THREE.PlaneGeometry(W, H), fm = new THREE.MeshBasicMaterial({ map: sign, color: new THREE.Color(1.05, 1.0, .92) }), front = new THREE.Mesh(fg, fm); front.position.set(0, y, .2); own.push(fg, fm); board.castShadow = false; r.add(front);
    const bg = new THREE.SphereGeometry(.065, 8, 6), bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.0) }), n = 24, bulbs = new THREE.InstancedMesh(bg, bm, n * 2), q = new THREE.Matrix4(); for (let i = 0; i < n * 2; i++) bulbs.setMatrixAt(i, q.makeTranslation(-W / 2 + (i % n + .5) * W / n, y + (i < n ? 1 : -1) * (H / 2 + .06), .24)); own.push(bg, bm, bulbs); r.add(bulbs, lamp('#ffb868', 26, 9, [0, 3.6, 2.2]));
  }
  /** a point in the street, as the same point in the barangay whose way in is at z = `gate` */
  into(p: THREE.Vector3, gate: number) { return p.set(p.z - ARCH.z, p.y, gate - (p.x - ARCH.x)); }
  turn(d: THREE.Vector3) { return d.set(d.z, d.y, -d.x); }
  /** draws the barangay into the opening, as `eye` sees it. Call once a frame, before the street itself is drawn */
  show(e: Engine, town: Barangay, eye: THREE.PerspectiveCamera, dt: number, t: number) {
    const c = this.cam, { d, v } = this, gl = e.gl, gate = town.gate; eye.updateMatrixWorld(); eye.getWorldDirection(d);
    // nothing on this side of the opening may get in the way: start drawing where the opening starts
    let near = 1e9; for (const y of [0, ARCH.h]) for (const z of [-.5, .5]) near = Math.min(near, v.set(ARCH.x, y, ARCH.z + z * ARCH.w).sub(eye.position).dot(d));
    c.fov = eye.fov; c.aspect = eye.aspect; c.near = Math.max(eye.near, near * .97); c.far = 160; c.updateProjectionMatrix(); this.into(c.position.copy(eye.position), gate); c.lookAt(this.turn(d).add(c.position)); c.updateMatrixWorld(); town.update(dt, t, c);
    gl.getDrawingBufferSize(this.size); if (this.rt.width !== this.size.x || this.rt.height !== this.size.y) this.rt.setSize(this.size.x, this.size.y); this.u.res.value.copy(this.size); this.u.on.value = 1;
    const sh = gl.shadowMap.needsUpdate; gl.setRenderTarget(this.rt); gl.clear(); gl.render(town.scene, c); gl.setRenderTarget(null); gl.shadowMap.needsUpdate = sh;
  }
  dispose() { this.own.forEach(o => o.dispose()); }
}
