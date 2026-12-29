import * as THREE from 'three';
import { rng, tex } from '@/engine/paint';
import { word } from './props';

const V = THREE.Vector3, UP = new V(0, 1, 0);
type G2 = CanvasRenderingContext2D;
/** one thing thrown: from where, how fast, when, how it turns, how big */
export interface Flight { p: THREE.Vector3; v: THREE.Vector3; t: number; a: THREE.Vector3; s: number; w: number }
/** Things in the air. Every flight is known from its start, so any moment can be shown without the ones before it. */
export class Swarm {
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new V(); private s = new V();
  /** low: the height things come to rest at; without it they keep falling */
  constructor(readonly mesh: THREE.InstancedMesh, private all: Flight[], private g = 13, private low?: (x: number, z: number) => number, private drag = 0) {}
  at(k: number) {
    this.all.forEach((c, i) => {
      const t = k - c.t; if (t < 0) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); return; }
      const d = this.drag ? (1 - Math.exp(-this.drag * t)) / this.drag : t, x = c.p.x + c.v.x * d, z = c.p.z + c.v.z * d; let y = c.p.y + c.v.y * d - this.g * (this.drag ? (t - d) / this.drag : t * t / 2); const floor = this.low ? this.low(x, z) : -1e9, lies = y < floor; if (lies) y = floor; const w = lies ? 0 : t;
      this.e.set(lies ? .15 : c.w + c.a.x * w, c.w + c.a.y * w, lies ? .1 : c.a.z * w); this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e), this.s.setScalar(c.s)); this.mesh.setMatrixAt(i, this.m);
    }); this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** one puff: from where, drifting how, when, how big it gets, how long it lasts */
export interface Puff { p: THREE.Vector3; v: THREE.Vector3; t: number; s: number; life: number }
/** Smoke, dust and cloud as brush marks: flat, always facing the camera, lit side and shadow side. */
export class Haze {
  readonly mesh: THREE.InstancedMesh; readonly mat: THREE.ShaderMaterial; private a: THREE.InstancedBufferAttribute; private m = new THREE.Matrix4(); private p = new V(); private s = new V(); private q = new THREE.Quaternion();
  constructor(private all: Puff[], light: string, dark: string, private k = 1) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { lit: { value: new THREE.Color(light) }, dim: { value: new THREE.Color(dark) }, sun: { value: new THREE.Vector2(.5, .8) } },
      vertexShader: 'attribute vec2 al;varying vec2 q;varying vec2 w;void main(){q=uv*2.-1.;w=al;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);float r=al.y*6.28;c.xy+=vec2(cos(r)*position.x-sin(r)*position.y,sin(r)*position.x+cos(r)*position.y)*s;gl_Position=projectionMatrix*c;}',
      fragmentShader: `uniform vec3 lit,dim;uniform vec2 sun;varying vec2 q,w;float h(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float b=n(q*2.2+w.y*40.)*.6+n(q*5.+w.y*70.)*.4,r=length(q)+(.5-b)*.75;float o=smoothstep(.86,.55,r)*w.x;if(o<.01)discard;float ro=w.y*6.28;vec2 u=vec2(cos(ro)*q.x-sin(ro)*q.y,sin(ro)*q.x+cos(ro)*q.y);float l=smoothstep(-.35,.45,dot(u,normalize(sun))+(b-.5)*1.1);gl_FragColor=vec4(mix(dim,lit,floor(l*3.+.5)/3.),o);}` });
    const g = new THREE.PlaneGeometry(2, 2), n = all.length; this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('al', this.a); this.mesh = new THREE.InstancedMesh(g, this.mat, n);
  }
  at(k: number) {
    this.all.forEach((c, i) => { const t = k - c.t, p = t / c.life, on = p > 0 && p < 1, d = (1 - Math.exp(-2.2 * Math.max(0, t))) / 2.2; this.m.compose(this.p.copy(c.p).addScaledVector(c.v, d), this.q, this.s.setScalar(on ? c.s * (.35 + .65 * (1 - Math.pow(1 - p, 3))) : 0)); this.mesh.setMatrixAt(i, this.m); this.a.setXY(i, on ? Math.min(1, p * 9) * Math.pow(1 - p, .8) * this.k : 0, i * .618 % 1); }); this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true;
  }
}

/** a sheet that only glows, with its own shader; q runs from -1 to 1 */
export function glow(w: number, h: number, frag: string, u: Record<string, THREE.IUniform> = {}, blend: THREE.Blending = THREE.AdditiveBlending) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 }, ...u }, transparent: true, depthWrite: false, blending: blend, side: THREE.DoubleSide, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t,k;varying vec2 q;\nfloat h(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\n${frag}` })); }
/** a fan of light in any colour */
export function fan(inner: string, outer: string, n = 16) { return glow(40, 40, `uniform vec3 a,b;void main(){float r=length(q),g=atan(q.y,q.x)/6.28318*${n}.+t*.22,i=floor(g),f=abs(fract(g)-.5)*2.,w=.42+.34*h(vec2(mod(i,${n}.),1.)),s=smoothstep(w,w-.12,f);float o=s*(.55+.45*h(vec2(mod(i,${n}.),4.)))*smoothstep(1.,.12,r)*smoothstep(.02,.16,r);gl_FragColor=vec4(mix(a,b,smoothstep(.05,.6,r))*o*k,1.);}`, { a: { value: new THREE.Color(inner) }, b: { value: new THREE.Color(outer) } }); }
/** a painted backdrop that ignores light and fog */
export function backdrop(w: number, h: number, draw: (g: G2, w: number, h: number) => void, px = 1024) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(px, Math.round(px * h / w), draw), fog: false, depthWrite: false })); }
/** loose horizontal brush marks over a picture */
export function strokes(g: G2, w: number, h: number, n: number, cols: string[], seed = 3, long = .2, thick = .02) { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[r() * cols.length | 0]; g.globalAlpha = .05 + r() * .2; const a = r() * w, b = r() * h, l = w * long * (.3 + r()), t = h * thick * (.3 + r()); g.beginPath(); g.ellipse(a, b, l, t, (r() - .5) * .16, 0, 7); g.fill(); } g.globalAlpha = 1; }

/** lightning from a to b: a jagged ribbon that is somewhere else every few frames */
export class Bolt {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private d = new V(); private s = new V(); private c = new V();
  constructor(color: string, k = 4, private n = 18) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6 * 3), 3)); this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); }
  set(a: THREE.Vector3, b: THREE.Vector3, seed: number, cam: THREE.Vector3, wide = .06, wild = .12) {
    const r = rng((seed * 7919 + 104729) % 2147483646 + 1), n = this.n, L = a.distanceTo(b), P: THREE.Vector3[] = []; this.d.subVectors(b, a).normalize(); this.s.subVectors(cam, a).cross(this.d).normalize(); this.c.crossVectors(this.d, this.s);
    for (let i = 0; i <= n; i++) { const e = Math.sin(i / n * Math.PI), o = (r() - .5) * 2 * wild * L * Math.sqrt(e), z = (r() - .5) * wild * L * e; P.push(new V().lerpVectors(a, b, i / n).addScaledVector(this.s, o).addScaledVector(this.c, z)); }
    const q = this.mesh.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < n; i++) { const w0 = wide * (1 - i / n * .6) * (.6 + r() * .8), w1 = wide * (1 - (i + 1) / n * .6) * .9, A = P[i], B = P[i + 1], s = this.s; const v = [[A, w0], [A, -w0], [B, w1], [B, w1], [A, -w0], [B, -w1]] as [THREE.Vector3, number][]; v.forEach(([p, w], j) => q.setXYZ(i * 6 + j, p.x + s.x * w, p.y + s.y * w, p.z + s.z * w)); } q.needsUpdate = true;
  }
}

/** the name of a move: one or two blocks of letters. Each: what it says, how tall, where, colours from top to bottom, rim, shadow */
export interface Letters { s: string; px: number; x: number; y: number; fill: string[]; rim: string; drop?: string; k?: number }
export function nameplate(lines: Letters[], h = 560) {
  const map = tex(2048, h, (g, w) => { g.clearRect(0, 0, w, h); for (const l of lines) { const q = g.createLinearGradient(0, l.y - l.px * .42, 0, l.y + l.px * .36); l.fill.forEach((c, i) => q.addColorStop(i / Math.max(1, l.fill.length - 1), c)); word(g, l.s, l.x, l.y, l.px, q, l.rim, l.drop ?? '#0a0405', l.k ?? 1); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1 * h / 2048), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.renderOrder = 30; return m;
}

/** many copies of something cut out of a fighter's model, which may be made of several meshes */
export class Copies {
  readonly root = new THREE.Group(); private all: THREE.InstancedMesh[];
  constructor(piece: THREE.Group, readonly n: number) { this.all = piece.children.map(o => { const m = o as THREE.Mesh, i = new THREE.InstancedMesh(m.geometry, m.material, n); i.castShadow = i.receiveShadow = true; this.root.add(i); return i; }); this.root.traverse(o => { if (o !== this.root) o.userData.lent = true; }); }
  set(i: number, m: THREE.Matrix4) { this.all.forEach(q => q.setMatrixAt(i, m)); }
  done() { this.all.forEach(q => { q.instanceMatrix.needsUpdate = true; }); }
}
/** where each one goes, without making a new matrix every time */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new V(), S = new V();
export const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
export { UP };
/** the sky and what stands far away, all the way round. The middle of the picture is -z, its right side +x */
export function panorama(r: number, h: number, draw: (g: G2, w: number, h: number) => void, low = -2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), new THREE.MeshBasicMaterial({ map: tex(3072, 640, draw), side: THREE.BackSide, fog: false, depthWrite: false })); m.scale.x = -1; m.position.y = h / 2 + low; m.renderOrder = -5; return m; }

/** one block of something that will come down: where, how big, turned how, what colour, when it lets go, and where it ends */
export interface Block { p: THREE.Vector3; s: THREE.Vector3; r?: THREE.Euler; c?: string; t: number; v?: THREE.Vector3; a?: THREE.Vector3; low?: number }
/** Things that stand until they fall, and then lie where they land. */
export class Fall {
  readonly mesh: THREE.InstancedMesh; private land: number[]; private p = new V(); private e = new THREE.Euler(); private q = new THREE.Quaternion(); private m = new THREE.Matrix4(); private none = new V();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], private all: Block[], private g = 20) {
    this.mesh = new THREE.InstancedMesh(geo, mat, all.length); this.mesh.castShadow = this.mesh.receiveShadow = true; const c = new THREE.Color(); all.forEach((b, i) => { if (b.c) this.mesh.setColorAt(i, c.set(b.c)); });
    this.land = all.map(b => { const v = b.v?.y ?? 0, h = Math.max(0, b.p.y - (b.low ?? 0)); return (v + Math.sqrt(v * v + 2 * g * h)) / g; }); this.at(-1);
  }
  at(k: number) {
    this.all.forEach((b, i) => { const t = Math.min(Math.max(0, k - b.t), this.land[i]), v = b.v ?? this.none, a = b.a ?? this.none; this.p.set(b.p.x + v.x * t, b.p.y + v.y * t - this.g * t * t / 2, b.p.z + v.z * t); this.e.set((b.r?.x ?? 0) + a.x * t, (b.r?.y ?? 0) + a.y * t, (b.r?.z ?? 0) + a.z * t); this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q.setFromEuler(this.e), b.s)); }); this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** a steel beam, one unit long, lying along y */
export function beam(w = .5, d = .7, t = .1) { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, -b + t); s.lineTo(t / 2, -b + t); s.lineTo(t / 2, b - t); s.lineTo(a, b - t); s.lineTo(a, b); s.lineTo(-a, b); s.lineTo(-a, b - t); s.lineTo(-t / 2, b - t); s.lineTo(-t / 2, -b + t); s.lineTo(-a, -b + t); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateX(Math.PI / 2); }

/** a crack in the ground from a to b with side branches; `k` says how far it has come */
export function crack(a: THREE.Vector3, b: THREE.Vector3, wide: number, hot: string, seed = 5) {
  const R = rng(seed), P: number[] = [], S: number[] = [], line = (A: THREE.Vector3, B: THREE.Vector3, w: number, from: number, to: number, n: number, deep: number) => {
    const d = new V().subVectors(B, A), L = d.length(); d.normalize(); const s = new V(d.z, 0, -d.x), pts = Array.from({ length: n + 1 }, (_, i) => new V().lerpVectors(A, B, i / n).addScaledVector(s, i && i < n ? (R() - .5) * L * .09 : 0));
    for (let i = 0; i < n; i++) { const f = (j: number) => w * (1 - j / n * .55) * (j ? .7 + R() * .6 : 1), w0 = f(i), w1 = i === n - 1 && deep ? 0 : f(i + 1), q = [[pts[i], w0, -1], [pts[i], -w0, 1], [pts[i + 1], w1, -1], [pts[i + 1], w1, -1], [pts[i], -w0, 1], [pts[i + 1], -w1, 1]] as const; q.forEach(([p, o, e], j) => { P.push(p.x + s.x * o, p.y, p.z + s.z * o); S.push(from + (to - from) * ((j === 0 || j === 1 || j === 4 ? i : i + 1) / n), e); });
      if (deep < 2 && R() < .55) { const an = (R() < .5 ? 1 : -1) * (.5 + R() * .6), dir = d.clone().applyAxisAngle(UP, an), g = from + (to - from) * i / n; line(pts[i], pts[i].clone().addScaledVector(dir, L * (.1 + R() * .16)), w * .45, g, g + .2, 5, deep + 1); } }
  }; line(a, b, wide, 0, 1, 22, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(S, 2));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, heat: { value: 1 }, hot: { value: new THREE.Color(hot) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k,heat;uniform vec3 hot;varying vec2 q;void main(){if(q.x>k)discard;float c=1.-abs(q.y),f=smoothstep(.25,.0,k-q.x);gl_FragColor=vec4(mix(vec3(.02,.012,.01),hot*(1.2+f*3.),smoothstep(.35,.9,c)*(heat*.75+f)),1.);}' }));
}
/** a ring of light running outwards over the ground or through the air */
export function ring(color: string) { return glow(2, 2, 'uniform vec3 c;void main(){float r=length(q),e=n(vec2(atan(q.y,q.x)*4.,t*3.))*.09;float o=smoothstep(.62+e,.93,r)*smoothstep(1.,.95,r);gl_FragColor=vec4(c*o*k,1.);}', { c: { value: new THREE.Color(color) } }); }
/** rain in a box round the origin, as short strokes; `u.t` runs it, `u.k` thins it out */
export function rain(n: number, wide = 26, tall = 14, color = '#9fd0e0') {
  const R = rng(77), P: number[] = [], Q: number[] = []; for (let i = 0; i < n; i++) { const x = (R() - .5) * wide, y = R() * tall, z = (R() - .5) * wide, l = .25 + R() * .5, w = .006 + R() * .008; for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) { P.push(x, y, z); Q.push(a * w, b * l); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: .5 }, c: { value: new THREE.Color(color) } }, vertexShader: `uniform float t;varying float f;void main(){vec3 p=position;float v=17.+fract(p.x*7.3)*8.;p.y=mod(p.y-t*v,${tall.toFixed(1)});p.x+=p.y*-.1;vec4 c=modelViewMatrix*vec4(p,1.);c.xy+=vec2(uv.x-uv.y*.1,uv.y);f=smoothstep(26.,3.,-c.z);gl_Position=projectionMatrix*c;}`, fragmentShader: 'uniform vec3 c;uniform float k;varying float f;void main(){gl_FragColor=vec4(c,k*f);}' }));
}
/** a sign whose words change: drawn again only when `key` does */
export class Board {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private c = document.createElement('canvas'); private key = '';
  constructor(w: number, h: number, private px: number, glowing = 1, private clear = false) { this.c.width = px; this.c.height = Math.round(px * h / w); const map = new THREE.CanvasTexture(this.c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: clear, fog: false, color: new THREE.Color(glowing, glowing, glowing) })); }
  draw(key: string, fn: (g: G2, w: number, h: number) => void) { if (key === this.key) return; this.key = key; const g = this.c.getContext('2d')!; g.save(); if (this.clear) g.clearRect(0, 0, this.px, this.c.height); fn(g, this.px, this.c.height); g.restore(); this.mesh.material.map!.needsUpdate = true; }
}
