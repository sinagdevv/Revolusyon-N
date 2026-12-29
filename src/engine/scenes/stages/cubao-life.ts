import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../paint';
import { Batch } from './parts/batch';
import { looks, person } from './parts/props';
import type { StageHost } from './types';

/** Cubao Expo nightlife: a young crowd, a car and scooter on the back street, a skateboarder, photographer flash. Visual only. */
const ALT = { shirt: ['#6a2fa8', '#1fb5a0', '#d83a8a', '#222630', '#e8e4da', '#b8e04a', '#e0602a'], pants: ['#1a1a22', '#3a2a5a', '#2a3a48', '#4a2030'], hair: ['#14100e', '#6a2a8a', '#1f6a8a', '#c84a7a', '#2a1a10'] };
const pick = <T,>(a: T[], R: () => number) => a[Math.floor(R() * a.length)];
interface P { g: THREE.Group; ph: THREE.Mesh; cup: THREE.Mesh | null; bx: number; by: number; ph0: number; lean: number; v: number; hold: number; cupT: number; mover: boolean }
const hits = new WeakMap<StageHost, (level: number) => void>();
export const lifeHit = (h: StageHost, level: number) => hits.get(h)?.(level);

export function cubaoLife(h: StageHost) {
  const s = h.scene, own = h.own, R = rng(2311), bs = new Batch(77);
  const gl = (c: string) => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const phoneG = new THREE.BoxGeometry(.09, .15, .02), phoneM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, 1, 1.5), fog: false }), cupG = new THREE.CylinderGeometry(.035, .03, .08, 6), cupM = gl('#f4f0e6'); own.push(phoneG, phoneM, cupG, cupM);
  // --- the people: each one a merged group so it can sway/lean on its own ---
  const ppl: P[] = [];
  const add = (x: number, z: number, ry: number, pose: number, extra?: (b: Batch) => void, cup = false, mover = false) => {
    const b = new Batch(100 + ppl.length), l = { shirt: pick(ALT.shirt, R), pants: pick(ALT.pants, R), skin: looks(R).skin, hair: pick(ALT.hair, R) }; person(b, 0, 0, 0, l, pose, .95); extra?.(b);
    const g = b.mesh(h); g.position.set(x, 0, z); g.rotation.y = ry; const ph = new THREE.Mesh(phoneG, phoneM); ph.visible = false; ph.position.set(.22, 1.55, .3); g.add(ph);
    let c: THREE.Mesh | null = null; if (cup) { c = new THREE.Mesh(cupG, cupM); c.position.set(.2, .82, .3); g.add(c); }
    s.add(g); h.jump.push(g); ppl.push({ g, ph, cup: c, bx: 0, by: 0, ph0: R() * 9, lean: 0, v: 0, hold: 0, cupT: 3 + R() * 6, mover });
  };
  const young: [number, number, number][] = [[-16.5, -4.6, .2], [-6.6, -4.2, -.2], [1.4, -4.4, .15], [5.2, -4.8, -.3], [17.5, -4.3, .3], [19.2, -5, -.1]];
  young.forEach(([x, z, r]) => add(x, z, r, 0));
  add(-17.6, -5.2, .3, 0, b => { b.box(0, 1.1, -.2, .34, .55, .1, '#7a4a22', { r: .04 }); b.box(.05, 1.6, -.22, .06, .45, .06, '#5a3a18'); b.ball(0, 1.1, -.2, .01, '#000'); });   // musician: guitar-shaped box on his back
  const camX = 3.4, camZ = -4.6; add(camX, camZ, 0, 0, b => { b.box(.2, 1.4, .26, .22, .15, .14, '#16181c', { r: .02 }); b.cyl(.2, 1.4, .36, .05, .05, .06, '#8a9aaa', { rx: Math.PI / 2 }); });   // photographer
  for (const [x, z] of [[9.6, -6.6], [12.4, -6.9]]) add(x - .7, z, Math.PI / 2, 1, undefined, true);   // table customers
  add(8.9, -6.6, -1.4, 0, undefined, false);
  // bartender behind a counter at the bar shop
  bs.box(-5.6, .55, -7.5, 3.6, 1.1, .7, '#3a2a30', { r: .05 }); bs.box(-5.6, 1.12, -7.5, 3.7, .06, .8, '#d8c8a8'); bs.lamp(-5.6, 1.5, -7.9, 3, .06, .06, '#e7a352', 1.4); for (let i = 0; i < 5; i++) bs.cyl(-6.8 + i * .6, 1.3, -7.5, .045, .05, .3, ['#4a8a5a', '#aa4148', '#e7a352'][i % 3], { seg: 6 });
  s.add(bs.mesh(h)); add(-5.8, -8.2, 0, 0);
  // --- street vehicles ---
  const wg = (() => { const c = new THREE.CylinderGeometry(.34, .34, .22, 12).rotateX(Math.PI / 2).toNonIndexed(), k = new THREE.BoxGeometry(.5, .08, .26).toNonIndexed(), col = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r, gg, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
    col(c, .06, .06, .07); col(k, .6, .62, .66); return mergeGeometries([c, k])!; })(), wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }); own.push(wg, wm);
  const wheels: THREE.Mesh[] = [], wheel = (g: THREE.Group, x: number, y: number, z: number, sc = 1) => { const m = new THREE.Mesh(wg, wm); m.position.set(x, y, z); m.scale.setScalar(sc); g.add(m); wheels.push(m); return m; };
  const cb = new Batch(31), MAR = '#7a2a34', CR = '#e8dcc0';
  cb.box(0, .62, 0, 3.9, .46, 1.6, MAR, { r: .15, ao: .1 }); cb.box(1.25, .88, 0, 1.3, .16, 1.4, MAR, { r: .06, ao: .1 }); cb.box(-.35, 1.18, 0, 1.7, .56, 1.3, '#1c2430', { r: .12, ao: .1 }); cb.box(-.35, 1.5, 0, 1.9, .08, 1.45, CR, { r: .04, ao: .1 }); cb.box(-1.4, .95, 0, .7, .24, 1.4, MAR, { r: .08, ao: .1 });
  for (const x of [-1.2, 1.2]) for (const z of [-.8, .8]) cb.cyl(x, .5, z, .5, .5, .28, MAR, { rx: Math.PI / 2, seg: 12, ao: .1 });
  for (const z of [-.5, .5]) { cb.lampBall(2.0, .72, z, .15, '#fff0c8', 3); cb.lamp(-1.98, .72, z, .06, .12, .22, '#ff3a2a', 1.8); } cb.box(2.0, .38, 0, .1, .1, 1.7, CR, { r: .03 }); cb.box(-2.0, .38, 0, .1, .1, 1.7, CR, { r: .03 });
  const car = cb.mesh(h); for (const x of [-1.2, 1.2]) for (const z of [-.8, .8]) wheel(car, x, .34, z); car.position.set(0, 0, -11); s.add(car);
  const sb = new Batch(32); sb.box(0, .22, 0, 1.2, .1, .3, '#2a6a88', { r: .04 }); sb.box(.5, .7, 0, .08, .9, .08, '#14161a'); sb.box(.55, 1.12, 0, .08, .08, .5, '#14161a'); sb.box(-.2, .52, 0, .5, .12, .26, '#14161a'); sb.lamp(.62, .78, 0, .1, .16, .22, '#fff0c8', 2.4); person(sb, -.2, 0, Math.PI / 2, { shirt: '#e0602a', pants: '#1a1a22', skin: '#d9a67c', hair: '#14100e' }, 1, .85);
  const sc = sb.mesh(h); for (const x of [-.5, .55]) wheel(sc, x, .2, 0, .6); sc.position.set(20, 0, -10.2); s.add(sc);
  const kb = new Batch(33); kb.box(0, .1, 0, .75, .04, .22, '#aa4148', { r: .02 }); person(kb, 0, 0, Math.PI / 2, { shirt: '#1fb5a0', pants: '#2a3a48', skin: '#b07c58', hair: '#14100e' }, 0, .9);
  const sk = kb.mesh(h); sk.position.set(20, .08, -3.3); s.add(sk);
  // --- light tricks: a sweeping additive quad on the entrance facade, a camera flash sprite, two warm pulse lights ---
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d')!, gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv), qg = new THREE.PlaneGeometry(1, 1), mk = (o: number) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), sweepM = mk(0), flashM = mk(0); own.push(tex, qg, sweepM, flashM);
  const sweep = new THREE.Mesh(qg, sweepM), flash = new THREE.Mesh(qg, flashM); sweep.scale.set(4.5, 1.8, 1); sweep.position.set(0, 1.5, -13.55); flash.scale.set(1.6, 1.6, 1); flash.position.set(camX + .2, 1.45, camZ + .5); flash.visible = sweep.visible = false; s.add(sweep, flash);
  const hl = new THREE.PointLight('#ffe0a8', 0, 9, 2), fl = new THREE.PointLight('#ffd8a0', 0, 8, 2); hl.position.set(2.4, 1, 0); car.add(hl); fl.position.set(camX, 1.8, camZ + 1.2); s.add(fl);
  // --- the loop ---
  let n = 0, last = 0, acc = 0, nextFlash = 5, fT = -9, cx = 0, scx = 0; const phoneK = 90, phoneC = 11;
  const pop = (t: number) => { fT = t; };
  hits.set(h, level => { if (level < 2 || h.reducedMotion) return; pop(last); for (const p of ppl) if (p.cup === null || R() < .5) p.hold = .9 + R() * .5; });
  car.position.x = 1; car.visible = true; sc.visible = sk.visible = false;
  h.tick((t, still) => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (still) { for (const p of ppl) p.g.rotation.x = 0; car.position.x = 1; return; }
    // vehicles: every frame, cheap
    cx = -9 + ((t * 1.4) % 19); car.position.x = cx; car.visible = cx > -7 && cx < 8; const sp = -dt * 1.4 / .34; for (let i = 0; i < 4; i++) wheels[i].rotation.z += sp;
    const u = (t % 17) / 17, on = u < .3; sc.visible = on; if (on) { scx = 12 - 24 * (u / .3); sc.position.x = scx; sc.rotation.y = Math.PI; wheels[4].rotation.z += dt * 5 / .2; wheels[5].rotation.z += dt * 5 / .2; }
    sk.position.x = -16 + ((t * 2.8) % 32); sk.position.y = .08 + Math.abs(Math.sin(t * 9)) * .01; sk.visible = true;
    const near = car.visible && cx > -3 && cx < 5; sweep.visible = near; hl.intensity = near ? 7 : 0; if (near) { sweepM.opacity = .22 + .1 * Math.sin(t * 2.2); sweep.position.x = cx + 3.2; }
    // flash: random 6-12 s or on heavy hits; <= 0.1 s
    if (t > nextFlash) { pop(t); nextFlash = t + 6 + Math.random() * 6; }
    const f = Math.max(0, 1 - (t - fT) / .1); flash.visible = f > 0; flashM.opacity = f; fl.intensity = f * 14;
    // people: reduced-rate idle (every 3rd frame), spring integrated with the accumulated step
    acc += dt; if (++n % 3) return; const d = acc; acc = 0;
    for (let i = 0; i < ppl.length; i++) {
      const p = ppl[i], a = t + p.ph0; p.g.position.y = Math.max(0, Math.sin(a * 2.2)) * .012; p.g.rotation.z = Math.sin(a * .9) * .025;
      p.hold = Math.max(0, p.hold - d); p.ph.visible = p.hold > 0; const tgt = p.hold > 0 ? .22 : 0; p.v += (-phoneK * (p.lean - tgt) - phoneC * p.v) * d; p.lean += p.v * d; p.g.rotation.x = p.lean; if (p.hold > 0) p.ph.position.y = 1.5 + Math.sin(a * 6) * .01;
      if (p.cup) { p.cupT -= d; const k = p.cupT < 0 ? Math.sin(Math.min(1, -p.cupT / 1.1) * Math.PI) : 0; p.cup.position.y = .82 + k * .42; p.cup.position.z = .3 + k * .1; if (p.cupT < -1.1) p.cupT = 4 + Math.random() * 6; }
    }
  });
}
