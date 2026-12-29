import * as THREE from 'three';

/** Repeatable random numbers, so painted surfaces look the same on every visit. */
export function rng(seed: number) { let s = seed; return () => { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); return c;
}
export function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let sheet: THREE.Texture | null = null;
/** A tiling sheet of flat, hard-edged blade strokes. Red drives value, green warm/cool, blue breaks up the edges of light. */
export function brushSheet() {
  if (sheet) return sheet;
  const S = 1024, R = rng(4242), rr = (a: number, b: number) => a + R() * (b - a);
  const c = canvas(S, S, g => {
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1500; i++) {
      const big = i < 650, x = R() * S, y = R() * S, a = rr(-.45, .45) + (R() < .3 ? 1.35 : 0), L = (big ? rr(90, 240) : rr(24, 100)) / 2, W = (big ? rr(26, 70) : rr(5, 20)) / 2;
      const col = [0, 0, 0].map(() => Math.floor(Math.min(255, Math.max(0, 128 + (R() + R() - 1) * 140)))), skew = rr(-.5, .5) * W, ragged = Array.from({ length: 5 }, () => rr(-.16, .1) * L);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (x + ox < -150 || x + ox > S + 150 || y + oy < -150 || y + oy > S + 150) continue;
        g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.globalAlpha = big ? .8 : .9; g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        g.beginPath(); g.moveTo(-L + skew, -W); g.lineTo(L * .9 + skew, -W * .86); ragged.forEach((r, k) => g.lineTo(L + r, -W * .86 + (k + .5) / 5 * W * 1.8)); g.lineTo(L * .94 - skew, W); g.lineTo(-L - skew, W * .9); g.closePath(); g.fill(); g.restore();
      }
    }
  });
  sheet = new THREE.CanvasTexture(c); sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.anisotropy = 8;
  return sheet;
}

/**
 * Standard material repainted with flat brush planes and hard steps of light.
 * `strength` 0..1 says how much the brush sheet shows: 1 for sets, low for characters that already have painted textures.
 */
export function paint(o: THREE.MeshStandardMaterialParameters = {}, { strength = 1, steps = .85 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .78, metalness: 0, ...o });
  m.onBeforeCompile = s => {
    s.uniforms.uB = { value: brushSheet() }; s.uniforms.uS = { value: new THREE.Vector2(strength, steps) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
#else
vWp=(modelMatrix*vec4(position,1.)).xyz;vWn=normalize(mat3(modelMatrix)*normal);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uB;uniform vec2 uS;varying vec3 vWp;varying vec3 vWn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 bw=pow(abs(vWn)+1e-3,vec3(4.));bw/=bw.x+bw.y+bw.z;
vec3 bt=texture2D(uB,vWp.zy*.5).rgb*bw.x+texture2D(uB,vWp.xz*.3).rgb*bw.y+texture2D(uB,vWp.xy*.5).rgb*bw.z;
vec3 bs=texture2D(uB,vWp.zy*1.6+.3).rgb*bw.x+texture2D(uB,vWp.xz*1.1+.3).rgb*bw.y+texture2D(uB,vWp.xy*1.6+.3).rgb*bw.z;
bt=mix(vec3(.5),mix(bt,bs,.2),uS.x);
diffuseColor.rgb*=.66+.68*bt.r;
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.82,1.,1.1),vec3(1.2,.97,.86),smoothstep(.3,.7,bt.g)),uS.x);
// grime climbs walls from the ground, broken up by the strokes (sets only: strength-squared keeps painted characters clean)
float gr=smoothstep(1.4,0.,vWp.y)*(1.-abs(vWn.y))*uS.x*uS.x*(.55+.9*bt.b);
diffuseColor.rgb*=1.-gr*.4*vec3(.85,.95,1.1);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bt-.5,0.)).xyz*.6);')
      .replace('#include <opaque_fragment>', `
float pl=dot(outgoingLight,vec3(.3,.59,.11))+1e-4;
float pq=log2(pl)*1.5+(bt.b-.5)*.6,pf=floor(pq);
outgoingLight*=mix(1.,exp2((pf+smoothstep(.45,.55,pq-pf))/1.5)/pl,uS.y);
// shadows lean cool and saturated instead of going grey
outgoingLight*=mix(vec3(1.),vec3(.88,.92,1.1),(1.-smoothstep(.02,.3,pl))*uS.y*uS.x*.7);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paint5';
  return m;
}
