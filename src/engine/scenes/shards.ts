import * as THREE from 'three';
import { rng } from '../paint';

/** A flat panel that breaks into jagged pieces. Positions come straight from the time since the hit, so any moment can be drawn. */
export class Shards {
  readonly mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private n: number; private c: Float32Array; private v: Float32Array; private off: Float32Array; private ax: THREE.Vector3[] = []; private w: Float32Array; private q = new THREE.Quaternion(); private p = new THREE.Vector3();
  constructor(box: THREE.Box3, cols = 13, rows = 7, seed = 9) {
    const R = rng(seed), W = box.max.x - box.min.x, H = box.max.y - box.min.y, z = box.max.z + .05, n = this.n = cols * rows * 2, grid: [number, number][][] = [];
    for (let j = 0; j <= rows; j++) { grid.push([]); for (let i = 0; i <= cols; i++) grid[j].push([box.min.x + W * (i + (i % cols ? (R() - .5) * .85 : 0)) / cols, box.min.y + H * (j + (j % rows ? (R() - .5) * .85 : 0)) / rows]); }
    this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.off = new Float32Array(n * 9); this.w = new Float32Array(n); const col = new Float32Array(n * 9), cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, pal = ['#08080c', '#121219', '#26262e', '#0c0c12', '#e9e6e0', '#ffffff'].map(c => new THREE.Color(c)); let k = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const [a, b, d, e] = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      for (const t of R() < .5 ? [[a, b, d], [a, d, e]] : [[a, b, e], [b, d, e]]) {
        const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, far = Math.hypot(x - cx, y - cy) / (W / 2), s = (1.25 - far * .6) * (.6 + R() * .9); this.c.set([x, y, z], k * 3);
        this.v.set([(x - cx) * 3.2 * s + (R() - .5) * 5, 4 + (y - cy) * 2.6 * s + R() * 7, 9 * s + R() * 11], k * 3);
        if (R() < .42) { const f = 45 + R() * 75; this.v.set([(R() - .5) * f * .62, f * (.3 + R() * .26), f], k * 3); }   /* these fly up past the camera */
        this.w[k] = (R() - .5) * 26; this.ax.push(new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize());
        const h = pal[Math.floor(R() * R() * 6)]; t.forEach((g, m) => { this.off.set([(g[0] - x) * 1.02, (g[1] - y) * 1.02, 0], k * 9 + m * 3); h.toArray(col, k * 9 + m * 3); }); k++;
      }
    }
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.castShadow = true;
  }
  /** t: seconds since the hit; negative hides them */
  at(t: number) {
    this.mesh.visible = t >= 0; if (t < 0) return; const { c, v, off, p, q } = this, a = this.pos.array as Float32Array, drag = (1 - Math.exp(-1.5 * t)) / 1.5;
    for (let i = 0; i < this.n; i++) {
      const vy = v[i * 3 + 1], y0 = c[i * 3 + 1], land = (vy + Math.sqrt(vy * vy + 2 * 15 * y0)) / 15, T = Math.min(t, land), y = Math.max(.06, y0 + vy * T - 7.5 * T * T), k = (1 - Math.exp(-1.5 * T)) / 1.5; q.setFromAxisAngle(this.ax[i], this.w[i] * Math.min(drag, k));
      for (let m = 0; m < 3; m++) { const o = i * 9 + m * 3; p.set(off[o], off[o + 1], off[o + 2]).applyQuaternion(q); a[o] = c[i * 3] + v[i * 3] * k + p.x; a[o + 1] = Math.max(.05, y + p.y); a[o + 2] = c[i * 3 + 2] + v[i * 3 + 2] * k + p.z; }
    }
    this.pos.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
