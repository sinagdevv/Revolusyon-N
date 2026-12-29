import * as THREE from 'three';
import { paint, rng, tex } from '@/engine/paint';
import { face } from '@/engine/sheets';

type G2 = CanvasRenderingContext2D;
export const GOLD = ['#5a2c0c', '#a8641a', '#e2a33a', '#fff0b8', '#eebc50', '#9a5a18', '#4e260a'];
/** bands of dark, gold and highlight, the way a brush would lay metal down */
export function metal(g: G2, w: number, h: number, across = true) { const q = across ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h); GOLD.forEach((c, i) => q.addColorStop(i / (GOLD.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); const R = rng(31); for (let i = 0; i < 90; i++) { g.fillStyle = R() < .5 ? `rgba(60,24,6,${R() * .18})` : `rgba(255,236,170,${R() * .18})`; if (across) g.fillRect(R() * w, R() * h, 2 + R() * w * .05, h * (.1 + R() * .3)); else g.fillRect(R() * w, R() * h, w * (.1 + R() * .3), 2 + R() * h * .05); } }
/** a sun with eight rays, the mark of the Scatter Gods */
export function sun(g: G2, x: number, y: number, r: number, fill: string, line = '#5a1a0c') {
  g.save(); g.translate(x, y); g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = r * .07; g.lineJoin = 'round';
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); for (const [a, l] of [[-.17, .82], [.17, .82], [0, 1]]) { g.beginPath(); g.moveTo(-r * .1 + a * r * .5, -r * .44); g.lineTo(a * r * 1.25, -r * l); g.lineTo(r * .1 + a * r * .5, -r * .44); g.closePath(); g.fill(); g.stroke(); } g.restore(); }
  g.beginPath(); g.arc(0, 0, r * .46, 0, 7); g.fill(); g.stroke(); g.restore();
}
/** letters with a thick rim and a hard shadow */
export function word(g: G2, s: string, x: number, y: number, px: number, fill: string | CanvasGradient, rim: string, drop: string, k = 1) { g.font = `400 ${px}px ${face()}, "Bebas Neue", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * .13 * k; g.strokeStyle = drop; g.strokeText(s, x + px * .045, y + px * .06); g.fillStyle = drop; g.fillText(s, x + px * .045, y + px * .06); g.strokeStyle = rim; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); }

/** gold coins with a sun on them, `n` in one mesh */
export function coinMesh(n: number) {
  const f = tex(256, 256, g => { const q = g.createRadialGradient(96, 88, 10, 128, 128, 130); q.addColorStop(0, '#fff0b0'); q.addColorStop(.45, '#f0b440'); q.addColorStop(1, '#a8641a'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#7a3c0e'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.strokeStyle = '#ffe9a0'; g.lineWidth = 5; g.beginPath(); g.arc(126, 126, 112, 2.6, 5.4); g.stroke(); sun(g, 128, 128, 88, '#ffd970', '#7a3c0e'); });
  const edge = tex(256, 16, (g, w, h) => { g.fillStyle = '#d18c2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? '#8a4a14' : '#ffd870'; g.fillRect(i * 4, 0, 2, h); } });
  const geo = new THREE.CylinderGeometry(.17, .17, .036, 22), lit = (map: THREE.Texture) => paint({ map, emissive: '#c26a14', emissiveIntensity: .45, roughness: .5 }, { strength: .25, steps: .5 }), a = lit(edge), b = lit(f);
  const m = new THREE.InstancedMesh(geo, [a, b, b], n); m.castShadow = m.receiveShadow = true; return m;
}
const flat = (w: number, h: number, frag: string, u: Record<string, THREE.IUniform>) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 }, ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t,k;varying vec2 q;\n${frag}` })); return m; };
/** a fan of light behind the crown */
export function rays() { return flat(34, 34, `float h(float n){return fract(sin(n*91.7)*43758.5);}
void main(){float r=length(q),a=atan(q.y,q.x)/6.28318*16.+t*.22,i=floor(a),f=abs(fract(a)-.5)*2.,w=.42+.34*h(mod(i,16.)),s=smoothstep(w,w-.12,f);float o=s*(.55+.45*h(mod(i,16.)+3.))*smoothstep(1.,.12,r)*smoothstep(.05,.2,r);gl_FragColor=vec4(mix(vec3(1.3,.5,.08),vec3(.55,.06,.03),smoothstep(.05,.6,r))*o*.5*k,1.);}`, {}); }
/** the haze round the foot of the machine */
export function glowSheet() { return flat(30, 17, 'void main(){float r=length(q*vec2(1.,1.15));gl_FragColor=vec4(mix(vec3(1.2,.46,.1),vec3(.1,.22,.26),smoothstep(0.,.8,r))*pow(max(0.,1.-r),1.7)*k,1.);}', {}); }
/** lamps far out of focus, coming on one after another behind his head */
export function bokeh() { const m = flat(4.6, 2.6, `float h(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5);}
void main(){vec2 p=q*vec2(4.4,2.5);vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=floor(p)+vec2(float(x),float(y));float n=h(g);if(n<.45)continue;vec2 o=g+.5+(vec2(h(g+3.),h(g+7.))-.5)*.7;float r=.26+.3*h(g+11.),d=length(p-o),on=smoothstep(0.,.05,t-n*.28);
c+=mix(vec3(1.3,.62,.16),vec3(1.1,.18,.1),step(.72,h(g+5.)))*(smoothstep(r,r-.16,d)*.16+smoothstep(r-.12,r-.03,d)*smoothstep(r,r-.05,d)*.14)*on;}gl_FragColor=vec4(c,1.);}`, {}); m.position.set(-.2, 1.75, -2.2); return m; }
/** JACKPOT 777 */
export function title() {
  const map = tex(2048, 560, (g, w, h) => { g.clearRect(0, 0, w, h); const q = g.createLinearGradient(0, 120, 0, 430); q.addColorStop(0, '#fff6d4'); q.addColorStop(.48, '#ffc83e'); q.addColorStop(.5, '#f08a1c'); q.addColorStop(1, '#ffd35a'); const r = g.createLinearGradient(0, 120, 0, 430); r.addColorStop(0, '#ff5a3a'); r.addColorStop(.5, '#d8200f'); r.addColorStop(1, '#860c08');
    word(g, 'JACKPOT', 700, 290, 430, q, '#4a0f0a', '#0a0405'); word(g, '777', 1690, 280, 500, r, '#ffcf52', '#0a0405', .8); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1 * 560 / 2048), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, color: new THREE.Color(1, 1, 1) })); m.renderOrder = 30; return m;
}
