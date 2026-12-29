import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, rng } from '../../../paint';
import { GLOW } from '../../../ground';
import { glowMat } from '../../traffic';
import type { StageHost } from '../types';

type Opt = { ry?: number; rx?: number; rz?: number; r?: number; seg?: number; jit?: number; ao?: number; sy?: number };
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
/**
 * Collects primitives (bevelled boxes, cylinders, balls, tubes) into ONE solid mesh and ONE glowing mesh.
 * Colours go in vertex colours; the project's painted material does the brushwork. Contact darkening toward the ground is baked in.
 */
export class Batch {
  private solid: THREE.BufferGeometry[] = []; private lit: [THREE.BufferGeometry, number][] = []; private R: () => number;
  constructor(seed = 1) { this.R = rng(seed * 7919 + 13); }
  private put(g0: THREE.BufferGeometry, x: number, y: number, z: number, col: string | number, o: Opt, glow = 0) {
    const g = g0.index ? g0.toNonIndexed() : g0; E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); Q.setFromEuler(E); M.compose(P.set(x, y, z), Q, S.set(1, 1, 1)); g.applyMatrix4(M);
    const pos = g.attributes.position, n = pos.count, a = new Float32Array(n * 3), j = 1 + (this.R() - .5) * 2 * (o.jit ?? .06), ao = o.ao ?? .3; C.set(col as THREE.ColorRepresentation);
    for (let i = 0; i < n; i++) { const wy = pos.getY(i), f = glow ? 1 : (1 - ao) + ao * Math.min(1, Math.max(0, wy / 1.4)); a[i * 3] = C.r * j * f; a[i * 3 + 1] = C.g * j * f; a[i * 3 + 2] = C.b * j * f; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (glow) this.lit.push([g, glow]); else this.solid.push(g); return this;
  }
  /** centred box. `r` bevel radius (0 = hard) */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: string | number, o: Opt = {}) { return this.put(o.r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), x, y, z, col, o); }
  cyl(x: number, y: number, z: number, rt: number, rb: number, h: number, col: string | number, o: Opt = {}) { return this.put(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 8), x, y, z, col, o); }
  ball(x: number, y: number, z: number, r: number, col: string | number, o: Opt = {}) { const g = new THREE.SphereGeometry(r, o.seg ?? 8, Math.max(3, (o.seg ?? 8) >> 1)); if (o.sy) g.scale(1, o.sy, 1); return this.put(g, x, y, z, col, o); }
  /** a glowing box; `k` is the brightness multiplier (>1 blooms) */
  lamp(x: number, y: number, z: number, w: number, h: number, d: number, col: string | number, k = 1.6, o: Opt = {}) { return this.put(new THREE.BoxGeometry(w, h, d), x, y, z, col, o, k); }
  lampCyl(x: number, y: number, z: number, r: number, h: number, col: string | number, k = 1.6, o: Opt = {}) { return this.put(new THREE.CylinderGeometry(r, r, h, 8), x, y, z, col, o, k); }
  lampBall(x: number, y: number, z: number, r: number, col: string | number, k = 1.6) { return this.put(new THREE.SphereGeometry(r, 6, 4), x, y, z, col, {}, k); }
  /** round tube through points (pipes, conduit, cables) */
  tube(pts: [number, number, number][], r: number, col: string | number, o: Opt = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return this.put(new THREE.TubeGeometry(c, Math.max(2, pts.length * 3), r, 4, false), 0, 0, 0, col, { ...o, ao: o.ao ?? .1 }); }
  /** merged meshes. Solid casts shadows; the glow mesh is on the GLOW layer so wet floors mirror it */
  mesh(host: StageHost, { shadow = true, glowBoost = 1 } = {}) {
    const g = new THREE.Group(), own = host.own;
    if (this.solid.length) { const geo = mergeGeometries(this.solid)!, m = paint({ vertexColors: true, roughness: .8 }), s = new THREE.Mesh(geo, m); s.castShadow = shadow; s.receiveShadow = true; g.add(s); own.push(geo, m); }
    if (this.lit.length) { const parts = this.lit.map(([geo, k]) => { const a = geo.attributes.color as THREE.BufferAttribute, v = a.array as Float32Array; for (let i = 0; i < v.length; i++) v[i] *= k * glowBoost; return geo; }), geo = mergeGeometries(parts)!, m = glowMat(1), s = new THREE.Mesh(geo, m); s.layers.enable(GLOW); g.add(s); own.push(geo, m); }
    this.solid = []; this.lit = []; return g;
  }
}
