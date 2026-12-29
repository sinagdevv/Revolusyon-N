import * as THREE from 'three';
import type { StageHost } from '../types';

/** Soft round particles in one Points draw: dust, leaves, splashes, steam, drips. State lives in typed arrays. */
export class Sprites {
  readonly points: THREE.Points; private n: number; private p: Float32Array; private v: Float32Array; private life: Float32Array; private age: Float32Array; private size0: Float32Array; private col: Float32Array; private a0: Float32Array; private grav: Float32Array;
  private head = 0; private pa: THREE.BufferAttribute; private sa: THREE.BufferAttribute; private ca: THREE.BufferAttribute; private u = { uH: { value: 1000 } }; private sz = new THREE.Vector2();
  /** `budget` is how many may fly at once; `additive` for glowing things */
  constructor(host: StageHost, budget: number, additive = false) {
    const n = this.n = budget; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.age = new Float32Array(n).fill(9); this.size0 = new Float32Array(n); this.col = new Float32Array(n * 3); this.a0 = new Float32Array(n); this.grav = new Float32Array(n);
    const g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(this.p, 3); this.sa = new THREE.BufferAttribute(new Float32Array(n), 1); this.ca = new THREE.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('position', this.pa); g.setAttribute('aSize', this.sa); g.setAttribute('aCol', this.ca);
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'uniform float uH;attribute float aSize;attribute vec4 aCol;varying vec4 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vC=aCol;gl_PointSize=aSize*projectionMatrix[1][1]*uH*.5/max(.1,-mv.z);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d)*vC.a;if(a<.01)discard;gl_FragColor=vec4(vC.rgb,a);}',
    });
    m.onBeforeRender = r => { r.getDrawingBufferSize(this.sz); this.u.uH.value = this.sz.y; };
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 8; host.scene.add(this.points); host.own.push(g, m);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, col: THREE.ColorRepresentation, alpha = .6, gravity = -4) {
    const i = this.head++ % this.n, c = new THREE.Color(col); this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.age[i] = 0; this.size0[i] = size; this.col.set([c.r, c.g, c.b], i * 3); this.a0[i] = alpha; this.grav[i] = gravity;
  }
  update(dt: number) {
    const { p, v, age, life } = this, ca = this.ca.array as Float32Array, sa = this.sa.array as Float32Array, d = Math.exp(-dt * .8);
    for (let i = 0; i < this.n; i++) {
      if (age[i] >= life[i]) { sa[i] = 0; ca[i * 4 + 3] = 0; continue; }
      age[i] += dt; const k = Math.min(1, age[i] / life[i]); v[i * 3 + 1] += this.grav[i] * dt; v[i * 3] *= d; v[i * 3 + 2] *= d; if (this.grav[i] < 0 && p[i * 3 + 1] < .03 && v[i * 3 + 1] < 0) v[i * 3 + 1] *= -.2;
      for (let c = 0; c < 3; c++) p[i * 3 + c] += v[i * 3 + c] * dt;
      sa[i] = this.size0[i] * (.6 + .8 * k); ca[i * 4] = this.col[i * 3]; ca[i * 4 + 1] = this.col[i * 3 + 1]; ca[i * 4 + 2] = this.col[i * 3 + 2]; ca[i * 4 + 3] = this.a0[i] * Math.min(1, k * 8) * (1 - k);
    }
    this.pa.needsUpdate = this.sa.needsUpdate = this.ca.needsUpdate = true;
  }
}
/** a seeded random in [a,b] */
export const span = (R: () => number, a: number, b: number) => a + R() * (b - a);
