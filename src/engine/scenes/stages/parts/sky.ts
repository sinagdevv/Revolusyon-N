import * as THREE from 'three';
import { rng, tex } from '../../../paint';
import type { StageHost } from '../types';

/** the dome is a half-open cylinder like the existing night skies: radius 95, 90 tall, centred y = 34, facing -z. Horizon (y = 0 at the cylinder wall) sits at v = 11/90. */
export const HORIZON_V = 11 / 90;
export const domeMesh = (map: THREE.Texture) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(95, 95, 90, 40, 1, true, Math.PI * .4, Math.PI * 1.2), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.set(0, 34, 0); m.renderOrder = -1; return m; };

export interface SunsetOpt { top: string; mid: string; low: string; hor: string; clouds: string[]; sunU: number; sunV: number }
/** the painted sunset: a gradient, flowing brush clouds in warm bands, and the sun's glow. */
export function sunsetSky(o: SunsetOpt) {
  const R = rng(77), w = 2048, h = 1024, hy = h * (1 - HORIZON_V);
  const t = tex(w, h, g => {
    const q = g.createLinearGradient(0, 0, 0, hy); q.addColorStop(0, o.top); q.addColorStop(.45, o.mid); q.addColorStop(.8, o.low); q.addColorStop(1, o.hor); g.fillStyle = q; g.fillRect(0, 0, w, hy + 2);
    g.fillStyle = o.hor; g.fillRect(0, hy, w, h - hy);
    // sun glow
    const sx = o.sunU * w, sy = (1 - o.sunV) * h, r = g.createRadialGradient(sx, sy, 0, sx, sy, 520); r.addColorStop(0, 'rgba(255,236,190,.95)'); r.addColorStop(.1, 'rgba(255,200,130,.65)'); r.addColorStop(.4, 'rgba(255,160,90,.22)'); r.addColorStop(1, 'rgba(255,140,80,0)'); g.fillStyle = r; g.fillRect(0, 0, w, hy);
    // cloud banks: soft puff clusters, cool tops and sun-lit warm undersides, then a few long cirrus streaks high up
    const rgb = (c: string) => { const t = new THREE.Color(c); return `${Math.round(t.r * 255)},${Math.round(t.g * 255)},${Math.round(t.b * 255)}`; };
    const puff = (x: number, y: number, rx: number, ry: number, col: string, a: number) => { const c = rgb(col); g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.55, `rgba(${c},${a * .6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); };
    for (let i = 0; i < 70; i++) {
      const k = Math.pow(R(), 1.3), cy = hy - (.03 + k * .8) * hy, cx = R() * w, W = 140 + R() * 420 * (1.2 - k * .6), H = W * (.12 + R() * .09), c = o.clouds[Math.floor(R() * o.clouds.length)], a = .55 + R() * .4;
      for (const ox of [-w, 0, w]) for (let j = 0; j < 9; j++) { const px = cx + ox + (R() - .5) * W * 1.5, py = cy + (R() - .5) * H * .8, rx = W * (.14 + R() * .16); puff(px, py - rx * .08, rx * 1.1, rx * .34, '#5d6490', a * .55); puff(px, py + rx * .08, rx, rx * .26, c, a * .7); puff(px, py + rx * .2, rx * .7, rx * .12, o.clouds[0], a * .6); }
    }
    for (let i = 0; i < 40; i++) { const y = hy * (.08 + R() * .6), x = R() * w, L = 120 + R() * 360; for (const ox of [-w, 0, w]) puff(x + ox, y, L, 3 + R() * 4, '#ffe0b8', .3); }
    g.globalAlpha = 1;
    const sun = g.createRadialGradient(sx, sy, 0, sx, sy, 46); sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(.55, 'rgba(255,232,170,.95)'); sun.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = sun; g.fillRect(sx - 60, sy - 60, 120, 120);
  });
  return t;
}

/** direction on the sky dome for a (u,v) of the sunset texture, for the water's reflection and the sun's light */
export function domeDir(u: number, v: number) { const th = Math.PI * .4 + u * Math.PI * 1.2, y = v * 90 - 11; return new THREE.Vector3(Math.sin(th) * 95, y, Math.cos(th) * 95).normalize(); }

/**
 * Cheap bay water: no planar reflection. Gentle summed-sine normals reflect the painted sky texture (so clouds and the sun path
 * appear on the water), with a fresnel blend into deep teal, a foam line where the seawall is and slow glints.
 */
export function water(host: StageHost, sky: THREE.Texture, sun: THREE.Vector3, opt: { y: number; wallZ: number; deep: string; far: string; calm?: number }) {
  const u = { uT: { value: 0 }, uSky: { value: sky }, uSun: { value: sun }, uDeep: { value: new THREE.Color(opt.deep) }, uFar: { value: new THREE.Color(opt.far) }, uWall: { value: opt.wallZ }, uCalm: { value: opt.calm ?? 1 }, uHit: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, fog: false, depthWrite: true,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uT,uWall,uCalm,uHit;uniform sampler2D uSky;uniform vec3 uSun,uDeep,uFar;varying vec3 vW;
vec3 skyAt(vec3 d){d.y=max(d.y,.003);float L=length(d.xz)+1e-3;float th=atan(d.x,d.z);if(th<0.)th+=6.2831853;float u=clamp((th-1.2566)/3.7699,0.,1.);float v=clamp((d.y/L*95.+11.)/90.,0.,1.);return texture2D(uSky,vec2(u,v)).rgb;}
float wv(vec2 p,vec2 dir,float f,float s){return sin(dot(p,dir)*f+uT*s);}
void main(){
  vec3 V=vW-cameraPosition;float dist=length(V);V/=dist;vec2 p=vW.xz;
  float fade=1./(1.+dist*.02);float amp=uCalm*(.05+uHit*.05)/(1.+dist*.035);
  float gx=cos(p.x*.7+uT*.9)*.5+cos(dot(p,vec2(.8,.6))*1.9+uT*1.3)*.8+cos(dot(p,vec2(-.5,.86))*3.1-uT*1.1)*.5+cos(dot(p,vec2(.2,1.))*5.3+uT*1.7)*.35*fade;
  float gz=cos(p.y*.9-uT*.8)*.5+cos(dot(p,vec2(.8,.6))*1.9+uT*1.3)*.6+cos(dot(p,vec2(-.5,.86))*3.1-uT*1.1)*.9+cos(dot(p,vec2(.2,1.))*5.3+uT*1.7)*.6*fade;
  vec3 n=normalize(vec3(-gx*amp*2.4,1.,-gz*amp*2.4));
  vec3 r=reflect(V,n);float f=pow(1.-clamp(dot(n,-V),0.,1.),4.);f=mix(.03,1.,f);
  vec3 refl=skyAt(r);
  float s=max(dot(r,uSun),0.);vec3 glint=vec3(1.,.78,.5)*(pow(s,180.)*1.6+pow(s,24.)*.12);
  float depthK=smoothstep(0.,40.,-vW.z);vec3 body=mix(uDeep*1.15,uDeep*.7,depthK);
  vec3 c=mix(body,refl,clamp(f*1.0+.0,0.,1.))+glint*f;
  float fo=smoothstep(2.2,0.,vW.z-uWall+1.)*(.5+.5*sin(uT*1.2+p.x*.9+sin(p.x*.3)*2.))*.45*step(vW.z,uWall+.2+sin(p.x*.5+uT*.4)*.15);
  fo*=step(uWall-3.,vW.z);c+=vec3(.9,.88,.8)*fo*.5;
  c=mix(c,uFar,smoothstep(70.,260.,dist)*.65);
  gl_FragColor=vec4(c,1.);}`,
  });
  const geo = new THREE.PlaneGeometry(520, 330).rotateX(-Math.PI / 2).translate(0, opt.y, opt.wallZ - 165 + 3); const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = -.5; host.scene.add(mesh); host.own.push(geo, m);
  return { mesh, u };
}

/** window-lit towers texture: dark wall with lit windows (warm), so a distant block reads as a building at night/dusk */
export function windowsTex(wall: string, lit: string[], seed = 5, density = .22) {
  const R = rng(seed), w = 128, h = 256; const t = tex(w, h, g => { g.fillStyle = wall; g.fillRect(0, 0, w, h); for (let y = 4; y < h - 4; y += 12) for (let x = 3; x < w - 3; x += 8) { if (R() < density) { g.fillStyle = lit[Math.floor(R() * lit.length)]; g.globalAlpha = .5 + R() * .5; g.fillRect(x, y, 5, 6); } else { g.fillStyle = 'rgba(8,12,28,.35)'; g.globalAlpha = 1; g.fillRect(x, y, 5, 6); } g.globalAlpha = 1; } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export interface Tower { x: number; z: number; w: number; d: number; h: number; tint?: string; crown?: 'flat' | 'spire' | 'step' }
/** merged towers sharing one windows texture: unlit, so fog and haze carry the depth */
export function towers(host: StageHost, list: Tower[], map: THREE.Texture, haze: string, hazeK = 0) {
  const geos: THREE.BufferGeometry[] = [], c = new THREE.Color(), hz = new THREE.Color(haze);
  for (const b of list) {
    const parts: [number, number, number, number, number][] = [[b.w, b.h + 10, b.d, 0, b.h / 2 - 5]]; if (b.crown === 'step') parts.push([b.w * .6, b.h * .12, b.d * .6, 0, b.h * 1.06 - 1]); if (b.crown === 'spire') parts.push([.5, b.h * .25, .5, 0, b.h * 1.12]);
    for (const [w, h, d, ox, oy] of parts) {
      const g = new THREE.BoxGeometry(w, h, d); g.translate(b.x + ox, oy, b.z); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / 6)), uv.getY(i) * Math.max(1, Math.round(h / 5)));
      const n = g.attributes.position.count, a = new Float32Array(n * 3); c.set(b.tint ?? '#ffffff').lerp(hz, hazeK); for (let i = 0; i < n; i++) { const k = .55 + .45 * Math.min(1, g.attributes.position.getY(i) / Math.max(8, b.h * .6)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); geos.push(g);
    }
  }
  const mod = (list: THREE.BufferGeometry[]) => list;
  const geo = mergeBoxes(mod(geos)), m = new THREE.MeshBasicMaterial({ map, vertexColors: true }), mesh = new THREE.Mesh(geo, m); host.scene.add(mesh); host.own.push(geo, m); return mesh;
}
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const mergeBoxes = (g: THREE.BufferGeometry[]) => mergeGeometries(g)!;
