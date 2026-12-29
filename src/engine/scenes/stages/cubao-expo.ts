import * as THREE from 'three';
import { rng } from '../../paint';
import { nightSky } from '../barangay';
import { keyLight, lamp } from '../set';
import { Batch } from './parts/batch';
import { cubaoLife, lifeHit } from './cubao-life';
import { Sprites } from './parts/fx';
import { cubaoTex } from './parts/ground';
import { Wires, chair, crowd, looks, person, plate, signTex, table } from './parts/props';
import { towers, windowsTex, type Tower } from './parts/sky';
import type { StageDef, StageHost } from './types';

/** AFTER HOURS — Cubao Expo, 11:43 PM. Low-rise retail, a retro neon gateway, string lights, an impromptu street gig. All storefront names and artwork are original. */
const PAL = { midnight: '#141D2D', amber: '#E7A352', crimson: '#AA4148', turquoise: '#54C2B0', violet: '#745579', cream: '#E1CEAB' };
interface St { sw: number; sp: Sprites; discs: THREE.Mesh[]; strings: THREE.Group; neon: THREE.Object3D[]; amp: THREE.MeshBasicMaterial; wires: Wires; seen: number }
const S = new WeakMap<StageHost, St>();

const def: StageDef = {
  id: 'cubao-expo', name: 'AFTER HOURS', location: 'Cubao Expo, Quezon City', time: '11:43 PM', weather: 'Cool, humid evening', models: [], ambience: 'cubao', thumbnail: '/stages/cubao-expo.webp', music: 'Filipino alternative-rock instrumental: funk bass, energetic drums, distorted guitar, electronic accents',
  build(h) {
    const s = h.scene, R = rng(1143), own = h.own, sky = nightSky('#070d18', '#111c30', '#2a3d58');
    h.base('#0a111c', '#101a2a', .011, sky); h.ground(cubaoTex(), 60, 40, 0, .55, { roughness: .82 });
    s.add(new THREE.HemisphereLight('#7a98c4', '#5a4638', 1.7), keyLight('#a8c0e4', 2.0, [10, 22, 14], 24));
    s.add(lamp(PAL.amber, 46, 15, [-12, 3.4, -6.4]), lamp(PAL.amber, 46, 15, [12, 3.4, -6.4]), lamp('#ffd8a0', 30, 12, [0, 4, 3]), lamp(PAL.turquoise, 14, 9, [-18, 2.6, -8]), lamp(PAL.crimson, 14, 9, [5, 2.8, -8.4]), lamp(PAL.violet, 12, 9, [21, 3, -8]));

    // --- the storefront row: two storeys, warm interiors, balconies, rooftops ---
    const b = new Batch(21), shops: [number, number, string, string][] = [[-19, 7, 'ALAGANG PLAKA', PAL.turquoise], [-12, 7, 'DAMIT NI KUYA', PAL.amber], [-5.4, 6, 'BAR NG GABI', PAL.crimson], [6.2, 6, 'KAPE AT KWENTO', PAL.amber], [13, 7, 'TINTA STUDIO', PAL.violet], [20.6, 8, 'UKAY-UKAY VINYL', PAL.turquoise]];
    shops.forEach(([x, w, , c], i) => {
      const hh = 7.2 + (i % 2) * .8; b.box(x, hh / 2, -11.6, w, hh, 5, '#2a3040', { ao: .4 }); b.box(x, 1.7, -9.0, w - .4, 3.2, .3, '#40465a', { ao: .2 }); b.lamp(x, 1.5, -8.8, w - 1.4, 2.2, .08, i % 2 ? '#c88848' : '#d8a870', .42); for (let m = -1; m <= 1; m++) b.box(x + m * (w - 1.4) / 3, 1.5, -8.7, .1, 2.3, .08, '#1c2230', { ao: 0 }); b.box(x, 1.0, -8.7, w - 1.3, .1, .08, '#1c2230', { ao: 0 });   // warm shop window
      b.box(x, 3.5, -8.4, w, .3, 1.5, c, { ao: .1 }); b.box(x, 4.35, -8.6, w - .6, .08, .1, '#c9ccd0'); for (let j = 0; j < 7; j++) b.box(x - w / 2 + .5 + j * (w - 1) / 6, 4.0, -8.0, .06, .7, .06, '#c9ccd0');   // balcony and railing
      b.lamp(x, 5.7, -9, w - 2, 1.6, .08, '#ffc890', .7); b.box(x, hh + .3, -11.6, w + .3, .5, 5.3, '#1c2230'); if (i % 2) b.box(x + 1.6, hh + 1.3, -11.8, 1.6, 1.6, 1.6, '#3a4252', { r: .1 });   // rooftop water tank
    });
    // the gateway between the two halves of the row
    for (const sx of [-1, 1]) { b.box(sx * 5.4, 4, -13, 1.6, 8, 1.6, '#4a2e30', { r: .1 }); b.box(sx * 5.4, 8.2, -13, 2, .6, 2, PAL.cream, { r: .1 }); b.lamp(sx * 5.4, 1.2, -12.1, .9, 1.6, .06, PAL.amber, 1.4); }
    b.box(0, 9.6, -13, 12.6, 2.6, 1.1, '#1a1018', { r: .12 });
    // Cubao Expo entrance: warm-orange facade, wide central opening onto a lit alley (z -14, clear of the fight area)
    { const fz = -13.8, O = '#d9772e'; b.box(-3.3, 4, fz, 2.8, 8, .4, O, { ao: .2 }); b.box(3.3, 4, fz, 2.8, 8, .4, O, { ao: .2 }); b.box(0, 5.9, fz, 3.8, 4.2, .4, O, { ao: .2 }); b.box(0, 3.95, fz + .25, 4, .2, .2, '#8a3a1a');
      b.lamp(0, 1.7, fz - .45, 3.4, 3.4, .1, '#ffd890', 1.3); b.lamp(0, 3.1, fz - .2, 3.4, .2, .1, '#ffe8b0', 1.6); b.box(0, .05, fz - 1.4, 3.4, .1, 2.6, '#7a5a3a', { ao: 0 }); }
    // seating: plastic and metal chairs with little tables, tuned to the cafe
    for (const [x, z, col] of [[9.6, -6.6, '#3a6ea8'], [12.4, -6.9, '#c84940'], [15.2, -6.5, '#e8e4da'], [-8.4, -6.4, '#3a6ea8'], [-3.2, -6.6, '#d8742a']] as const) { table(b, x, z, '#3a3e46'); chair(b, x - .7, z, Math.PI / 2, col); chair(b, x + .7, z, -Math.PI / 2, col); }
    // parked motorcycles
    for (const [x, z, ry, c] of [[-15, -6.4, .3, '#aa4148'], [-14.1, -6.2, .2, '#2a6a88'], [24.6, -6.1, Math.PI - .3, '#3a3e46']] as const) { const cs = Math.cos(ry), sn = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs]; for (const wx of [-.6, .6]) b.cyl(...P(wx, .3, 0), .3, .3, .12, '#14161a', { rx: Math.PI / 2, ry, seg: 10 }); b.box(...P(0, .62, 0), 1.2, .32, .32, c, { ry, r: .08 }); b.box(...P(-.2, .84, 0), .5, .1, .3, '#14161a', { ry }); b.lamp(...P(.82, .78, 0), .08, .16, .22, '#fff0c8', 1.6, { ry }); }
    // the impromptu stage: amps with little lights, a drum riser, three musicians
    const amp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, .5, .3), fog: false }), ag = new THREE.BoxGeometry(.12, .12, .05); own.push(amp, ag);
    b.box(-24.5, .18, -4.6, 6, .36, 3.4, '#2a2420', { ao: .4 }); for (const x of [-26.5, -22.4]) b.box(x, 1.2, -5.7, 1.1, 1.7, .7, '#16181c', { r: .06 }); b.box(-24.5, .75, -5.2, 1.6, .7, 1.4, PAL.crimson, { r: .1 });
    person(b, -25.8, -4.3, .6, looks(R), 0); person(b, -24.2, -4.2, .1, looks(R), 0); person(b, -22.9, -4.4, -.5, looks(R), 0);
    for (const x of [-18, 6, 22, -28]) { b.box(x, 3.0, -6.2, .14, 6, .14, '#2a2e34'); }
    s.add(b.mesh(h));
    const ampMeshes = new THREE.Group(); for (const x of [-26.5, -22.4]) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(ag, amp); m.position.set(x - .3 + i * .2, 1.95, -5.33); ampMeshes.add(m); } s.add(ampMeshes);

    // --- retro neon signs, the gateway lettering, vintage TVs ---
    const hang = new THREE.Group(), neon: THREE.Object3D[] = [], signs = new THREE.Group();
    for (const [x, w, name, c] of shops) { const p = plate(h, signTex(name, undefined, '#0c1018', c, { w: 512, h: 128, border: c, weight: 400, glow: true }), Math.min(5, w - .8), 1.15, [x, 5.6, -8.7], 0, 1.35); signs.add(p); neon.push(p); }
    const gate = plate(h, signTex('CUBAO EXPO', 'EST. NIGHT MARKET', '#120a14', PAL.amber, { w: 768, h: 256, border: PAL.amber, weight: 400, glow: true }), 9.4, 2.3, [0, 9.6, -12.4], 0, 1.4); signs.add(gate); neon.push(gate);
    { const S2 = 512, ct = document.createElement('canvas'); ct.width = ct.height = S2; const g = ct.getContext('2d')!, c = S2 / 2;
      g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fillStyle = '#d4202a'; g.fill(); g.beginPath(); g.arc(c, c, c - 40, 0, 7); g.fillStyle = '#ffd21f'; g.fill();
      g.fillStyle = '#b3151f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 78px Arial, sans-serif'; g.fillText('CUBAO', c, c - 80); g.fillText('EXPO', c, c); g.font = '800 54px Arial, sans-serif'; g.fillText('ENTRANCE', c, c + 90);
      const dt = new THREE.CanvasTexture(ct); dt.colorSpace = THREE.SRGBColorSpace; const dsk = plate(h, dt, 1.4, 1.4, [0, -.7, 0], 0, 1.1); dsk.material.transparent = true; dsk.material.alphaTest = .05; hang.position.set(0, 3.9, -8); hang.add(dsk); s.add(hang); }   // one landmark for both cameras: hangs at z -8, above and behind the fight (checked against the Hintayan plan and Suntukan side cameras)
    const tv = plate(h, signTex('NOW PLAYING', 'GIG TONIGHT · 12MN', '#06161a', PAL.turquoise, { w: 384, h: 192, border: '#2a8a98', weight: 400, glow: true }), 2.1, 1.05, [-12, 2.3, -8.7], 0, 1.2); signs.add(tv); s.add(signs); h.jump.push(signs);
    // spinning vinyl on the record shop front
    const dg = new THREE.CylinderGeometry(.42, .42, .03, 28).rotateX(Math.PI / 2), dm = new THREE.MeshStandardMaterial({ color: '#15151a', roughness: .4, metalness: .2, emissive: '#2a2a3a', emissiveIntensity: .3 }), discs: THREE.Mesh[] = []; own.push(dg, dm);
    for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(dg, dm); d.position.set(-21.2 + i * 1.35, 2.4, -8.8); s.add(d); discs.push(d); const lab = new THREE.Mesh(new THREE.CircleGeometry(.14, 12), new THREE.MeshBasicMaterial({ color: [PAL.crimson, PAL.amber, PAL.turquoise][i] })); lab.position.z = .02; d.add(lab); own.push(lab.geometry, lab.material as THREE.Material); }

    // --- string lights and cables ---
    const strings = new THREE.Group(), sb = new Batch(24);
    for (const [z, y0] of [[-4.6, 4.3], [-7.2, 4.9]] as const) for (let i = 0; i <= 44; i++) { const x = -26 + i * 1.18, y = y0 - Math.sin(i / 44 * Math.PI) * 0; const sag = Math.sin((i % 11) / 11 * Math.PI) * .45; sb.lampBall(x, y - sag, z, .09, i % 3 === 0 ? '#ffe2a0' : '#ffb868', 2.0); }
    strings.add(sb.mesh(h, { shadow: false })); s.add(strings); const wires = new Wires(h, [-28, -14, 0, 14, 28].flatMap(x => [{ a: [x, 6.4, -6.2] as [number, number, number], b: [x + 14, 6.5, -6.3] as [number, number, number], sag: .8 }, { a: [x, 5.9, -6.1] as [number, number, number], b: [x + 14, 6, -6.2] as [number, number, number], sag: .7 }]), '#0a0d12'); s.add(wires.lines);
    // --- people: customers at the tables, a crowd near the stage, a few walking ---
    s.add(crowd(h, 51, [[10.4, -5.6], [12.6, -5.8], [14.4, -5.5], [-8.8, -5.4], [-2.6, -5.6]], (x, z) => Math.atan2(-x, -z * .4), .35), crowd(h, 52, [[-27, -2], [-24.6, -1.2], [-22.2, -2.2], [-25.8, -.2], [-21.2, -1]], (x, z) => Math.atan2(-24 - x, -z - 5), .55));
    // --- the skyline behind: dark Quezon City blocks with a few lit windows ---
    const wm = windowsTex('#141c2c', ['#ffcf8a', '#ffe6b8', '#8fe4ee', '#ff9a78'], 31, .14), tl: Tower[] = [];
    for (let i = 0; i < 24; i++) tl.push({ x: -112 + i * 9.8 + R() * 4, z: -48 - R() * 22, w: 5 + R() * 7, d: 7, h: 12 + Math.pow(R(), 1.7) * 34, tint: i % 3 ? '#4a5878' : '#5a4a68' }); towers(h, tl, wm, '#121c2c', .5);

    const sp = new Sprites(h, 260); const st: St = { sw: 0, sp, discs, strings, neon, amp, wires, seen: 0 }; S.set(h, st);
    const o = new THREE.Object3D(), last = { t: 0 };
    h.tick((t, still) => {
      const T = still ? 4 : t, dt = Math.min(.05, Math.max(0, t - last.t)); last.t = t; const k = still ? 0 : 1, q = h.quality === 'low' ? 0 : h.quality === 'medium' ? 1 : 2, hit = Math.min(1.4, h.hit);
      discs.forEach((d, i) => { d.rotation.z = T * (1.3 + i * .15) * k; }); st.sw *= Math.exp(-dt * 1.5); hang.rotation.z = Math.sin(T * .9) * .02 * k + Math.sin(T * 4.6) * st.sw * k; hang.rotation.x = Math.sin(T * 3.7 + 1) * st.sw * .4 * k; strings.rotation.z = Math.sin(T * .8) * .004 * k + hit * Math.sin(T * 23) * .01 + Math.sin(T * 3.1) * st.sw * .06 * k; strings.position.y = Math.sin(T * 1.3) * .03 * k;
      wires.update(T, still ? 0 : hit); amp.color.setRGB(1.4 + hit * 2, .5 + hit, .3 + hit * .4).multiplyScalar(still ? 1 : .8 + .2 * Math.sin(T * 8.3));
      neon.forEach((n, i) => { n.visible = still || h.quality === 'low' || !(i === 1 && Math.sin(T * 17) * Math.sin(T * 2.3) > .93) && !(i === 5 && Math.sin(T * 11 + 1) * Math.sin(T * 1.7) > .95); });   // the odd flicker: a tube that is on its last legs
      if (!still && dt > 0) { if (q > 0 && Math.random() < dt * 4) sp.spawn(22.2 + (Math.random() - .5) * .6, 1.4, -6.2, (Math.random() - .5) * .2, .7, 0, 2.2, .32, '#dfe6ee', .18, .2);   // food-stall steam
        if (q === 2 && Math.random() < dt * 2.5) sp.spawn(-26 + Math.random() * 6, 1.8 + Math.random(), -3, 0, .3, .2, 3, .5, '#9aa8c0', .08, 0); }   // faint smoke over the gig
      void o; sp.update(dt);
    });
    cubaoLife(h);
    h.view([0, 1.9, 9.6], [0, 2.8, -10], 50);
  },
  reactions(h, level) {
    const st = S.get(h); if (!st || h.reducedMotion) return; lifeHit(h, level); if (level >= 2) st.sw = Math.max(st.sw, level === 3 ? .22 : .12); const sp = st.sp, r = Math.random, n = h.scale([0, 10, 24, 44][level]);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, v = .6 + r() * (1 + level); sp.spawn((r() - .5) * 5, .05, (r() - .5) * 2, Math.cos(a) * v, .5 + r() * level, Math.sin(a) * v * .5, .9 + r() * .7, .2 + r() * .1, '#cfc4b0', .3, -1); }   // dust
    if (level >= 2) for (let i = 0; i < h.scale(14); i++) sp.spawn(-12 + r() * 26, 2.5 + r() * 3, -7 + r() * 2, (r() - .5) * 1.4, -.4, (r() - .5), 2.2, .12, '#f0e4c8', .8, -.7);   // posters and flyers flutter down
    if (level === 3) for (let i = 0; i < h.scale(30); i++) sp.spawn(-26 + r() * 52, 3 + r() * 4, -5 + r() * 3, (r() - .5) * 3, 1.5 + r() * 2, 0, 1.4, .1, [PAL.turquoise, PAL.amber, PAL.crimson][i % 3], .9, -4);   // the crowd throws confetti
  },
  preview: [
    { t: 0, eye: [-15.5, 1.55, -4.6], aim: [-19, 2.6, -9.5], fov: 56 },   // beside the record shop's glowing window
    { t: 3, eye: [-9, 1.8, -3.2], aim: [-2, 3.2, -9], fov: 54 },          // tracking right under the string lights past the seated customers
    { t: 6, eye: [-1, 2.0, 3.4], aim: [3, 3.6, -11], fov: 52 },
    { t: 8.4, eye: [3.5, 2.3, 9.8], aim: [0, 5.4, -13], fov: 50 },        // out to the open ground with the gateway sign behind
    { t: 10.4, eye: [-8, 1.8, 2.2], aim: [-14, 2.8, -9.5], fov: 54 },
    { t: 12, eye: [-15.5, 1.55, -4.6], aim: [-19, 2.6, -9.5], fov: 56 },
  ],
  thumb: { eye: [-3.6, 1.9, 9.6], aim: [1, 4.6, -12], fov: 54 },
};
export default def;
void PAL;
