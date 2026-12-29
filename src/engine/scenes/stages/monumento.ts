import * as THREE from 'three';
import { rng } from '../../paint';
import { nightSky } from '../barangay';
import { keyLight, lamp } from '../set';
import { Batch } from './parts/batch';
import { Sprites } from './parts/fx';
import { monumentoTex } from './parts/ground';
import { Wires, barrier, cone, crowd, jeepney, lampPost, looks, person, plate, signTex, trike } from './parts/props';
import { towers, windowsTex, type Tower } from './parts/sky';
import type { StageDef, StageHost } from './types';

/** MONUMENTO OVERDRIVE — an open plaza beside the Monumento intersection, 8:26 PM after heavy rain. Fictionalised; the monument is a respectful stylised silhouette (stepped plinth, tapering pylon, sculpture groups). */
const PAL = { blue: '#243A50', charcoal: '#292E35', amber: '#F2A443', cyan: '#47BAC8', red: '#C84940', ivory: '#D8D0B8' };
interface St { sp: Sprites; rolling: THREE.Group[]; train: THREE.Group; cars: THREE.InstancedMesh; sig: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]; wires: Wires; barriers: THREE.Group; seen: number }
const S = new WeakMap<StageHost, St>();

/** the monument: three plinth steps, sculpture groups, a tapering pylon and a figure with a raised arm at the top */
function monument(b: Batch, x: number, z: number) {
  const stone = PAL.ivory, shade = '#a8a08a';
  b.box(x, .35, z, 18, .7, 13, '#6a6e72', { ao: .5 }); b.box(x, 1.0, z, 14.4, .6, 10.4, '#8a8a82', { ao: .4 }); b.box(x, 1.6, z, 11, .7, 7.6, stone, { ao: .3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * 4.2, pz = z + sz * 2.6; b.box(px, 3.0, pz, 2.2, 2.6, 1.6, shade, { r: .1 }); b.ball(px, 4.7, pz, .55, stone, { seg: 6 }); b.box(px, 3.9, pz, .7, 1.7, .5, stone, { rz: sx * .3 }); }
  for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) { const px = x - 3 + i * 2, pz = z + sz * 3.5; b.box(px, 2.5, pz, .6, 1.9, .5, shade, { jit: .12 }); b.ball(px, 3.7, pz, .3, stone, { seg: 5 }); }
  b.box(x, 3.6, z, 6.2, 4, 4.2, shade, { r: .12, ao: .25 }); b.box(x, 8.4, z, 4.6, 6.4, 3.2, stone, { ao: .15 });
  for (let i = 0; i < 6; i++) { const w = 4.2 - i * .5; b.box(x, 13 + i * 4.6, z, w, 4.7, w * .7, i % 2 ? stone : shade, { ao: 0 }); }
  b.box(x, 40.5, z, 1.2, 1.6, 1, stone, { ao: 0 }); b.ball(x, 42, z, .5, stone, { seg: 6 }); b.box(x + .9, 42.6, z, 1.5, .26, .3, stone, { rz: .9 }); b.box(x, 41, z + .65, 1.4, 1.2, .1, '#c9bfa0', { ao: 0 });
  for (const [px, pz] of [[-6, 4.2], [6, 4.2], [-6, -4.2], [6, -4.2]] as const) b.lamp(x + px, .8, z + pz, .5, 1.6, .5, PAL.amber, 1.8);   // sodium footlights on the plinth
  b.lamp(x, 24, z + 2.2, 3.2, 38, .12, '#9fd8e8', .5);   // a thin cool uplight stripe up the pylon face
}

const def: StageDef = {
  id: 'monumento', name: 'MONUMENTO OVERDRIVE', location: 'Monumento, Caloocan City', time: '8:26 PM', weather: 'After heavy rain', models: [], ambience: 'monumento', thumbnail: '/stages/monumento.webp', music: 'industrial electronic: aggressive bass, mechanical percussion, distorted guitar',
  build(h) {
    const s = h.scene, R = rng(826), own = h.own, sky = nightSky('#0b1522', '#1b3048', '#3a5a74');
    h.base('#0e1824', '#17293b', .0105, sky); h.ground(monumentoTex(), 60, 40, 0, .7, { roughness: .78 });
    s.add(new THREE.HemisphereLight('#86a6cc', '#4a3c30', 1.5), keyLight('#a8c4e0', 1.6, [12, 24, 14], 26));
    for (const x of [-11, 11, 0]) s.add(lamp(PAL.amber, 30, 13, [x, 4.2, -5.2]));   // warm sodium pools
    s.add(lamp(PAL.cyan, 16, 9, [-19, 3.2, -9]), lamp(PAL.red, 12, 8, [17, 3.4, -8.5]));

    // --- the plaza edge: kerb, railings, barriers, cones, jeepneys, trikes, vendors, commuters ---
    const b = new Batch(11), edge = -6.6;
    b.box(0, .16, edge, 80, .32, .9, '#6a6e72', { ao: .4 }); b.box(0, .02, edge + .6, 80, .05, .4, '#d8d0b8', { r: 0 }); b.box(0, .09, edge + .62, 80, .05, .12, PAL.amber, { ao: 0 });   // painted kerb
    for (let x = -36; x <= 36; x += 2.4) { b.box(x, .65, edge + .1, .07, .9, .07, '#9aa0a6', { ao: .2 }); } b.box(0, 1.08, edge + .1, 74, .06, .06, '#9aa0a6'); b.box(0, .68, edge + .1, 74, .04, .04, '#9aa0a6');
    for (const x of [-9, -6.6, 6.6, 9, 22, -22]) barrier(b, x, -5.4, 0, 2, '#2f6fa8', '#e8e4da');
    for (const [x, z] of [[-3.5, -5.6], [3.4, -5.7], [-14, -5.2], [14.6, -5.3], [17.6, -5.2], [-1, 5.8], [1.3, 5.9]] as const) cone(b, x, z);
    jeepney(b, -17, -5.6, 0, '#c84940', '#f4ecd8', PAL.amber, 2.2); jeepney(b, 20, -5.8, Math.PI, '#2b6f9a', '#f4ecd8', PAL.cyan, 2.2); trike(b, -24, -5.0, .4, '#d8742a'); trike(b, 26, -4.8, Math.PI - .3, '#3a8a6a');
    for (const [x, z, c] of [[-12.5, -4.0, '#d8c8a0'], [13.2, -4.2, '#c85f50']] as const) { b.box(x, .62, z, 1.7, .74, .9, '#d8d0bc', { r: .06 }); b.box(x, 1.1, z, 1.8, .08, 1, '#8a8a8a'); for (let i = 0; i < 7; i++) b.cyl(x, 2.55, z - .2, 0, 1.45, .45, i % 2 ? c : '#f4ecd8', { seg: 8, ry: i * .45, ao: 0 }); b.lamp(x, 1.2, z + .5, 1.2, .1, .05, '#ffd890', 2); }
    const waiting = looks(R); person(b, -10.4, -5.9, Math.PI, waiting, 0); person(b, -10.9, -5.8, Math.PI, looks(R), 0); person(b, 8.0, -5.9, Math.PI, looks(R), 0); person(b, 8.6, -5.7, Math.PI, looks(R), 0);
    for (const x of [-15, 15, 24, -26]) lampPost(b, x, -6.2, 6.2, 1, Math.PI, '#ffc070', '#3a424c', 2.6);
    s.add(b.mesh(h));

    // --- shops with illuminated signs along the back (original names) ---
    const sb = new Batch(12), shops: [number, string, string, number][] = [[-30, 'PARES NI TOTO', '#c84940', 5.4], [-23, 'LOAD AT BAYAD', '#2b6f9a', 4.4], [-16, 'BOTIKA ROSAL', '#2a8a6a', 6], [-9, '24H TINDAHAN', '#d8742a', 4.6], [14, 'KAINAN SA KANTO', '#c84940', 5], [21, 'GUPITAN', '#7a4aa8', 4.4], [28, 'WELDING & BAKAL', '#2b6f9a', 5.6]];
    shops.forEach(([x, , c, hh], i) => { sb.box(x, hh / 2, -13.5, 6, hh, 5, '#3a4048', { ao: .4 }); sb.box(x, 1.4, -10.9, 5.6, 2.4, .3, '#d8d0bc', { ao: .2 }); sb.lamp(x, 1.6, -10.7, 4.8, 1.6, .1, '#ffe0a8', .9); sb.box(x, 2.75, -10.6, 6, .35, 1.6, c, { ao: .1 }); for (let w = 0; w < 3; w++) sb.lamp(x - 1.8 + w * 1.8, 3.6 + (i % 2) * .6, -10.9, 1, 1.1, .08, '#ffd89a', .7); });
    s.add(sb.mesh(h, { shadow: false }));
    const signs = new THREE.Group(); shops.forEach(([x, name, c, hh]) => signs.add(plate(h, signTex(name, undefined, '#0e1418', '#ffd89a', { w: 512, h: 128, border: c, weight: 400, glow: true }), 4.6, 1.15, [x, hh + .2, -10.5], 0, 1.1))); s.add(signs); h.jump.push(signs);
    // digital billboards on poles (original ads) and a jeepney route sign
    const ads = new THREE.Group(); for (const [x, t1, t2, c] of [[-4, 'MONUMENTO', 'OVERDRIVE NIGHT MARKET', '#47BAC8'], [30, 'BAGONG DAAN', 'TRAFFIC UPDATE LIVE', '#F2A443']] as const) { const pb = new Batch(5); pb.box(x, 3.8, -12.2, .35, 7.6, .35, '#2a2e34'); ads.add(pb.mesh(h)); ads.add(plate(h, signTex(t1, t2, '#08121a', c, { w: 640, h: 256, border: c, weight: 400, glow: true }), 6.4, 2.6, [x, 8.4, -12.1], 0, 1.2)); } s.add(ads); h.jump.push(ads);
    const route = plate(h, signTex('MONUMENTO - DIVISORIA', undefined, '#120a04', '#ffb040', { w: 512, h: 96, border: '#8a5a14', weight: 400, glow: true }), 2.4, .45, [-17, 2.25, -4.6], 0, 1.4); s.add(route);

    // --- the monument, flanked by lamps, with commuters crossing under the signals ---
    const mb = new Batch(14); monument(mb, -8.5, -22); s.add(mb.mesh(h, { shadow: false }));
    // overpass, viaduct and the train
    const ob = new Batch(15); ob.box(0, 6.8, -17, 84, .5, 3.6, '#4a5058', { ao: .2 }); ob.box(0, 7.55, -15.3, 84, .9, .12, '#8a9096'); ob.lamp(0, 7.0, -15.2, 84, .1, .06, PAL.cyan, 1.3);
    for (const x of [-34, -18, 18, 34]) ob.box(x, 3.3, -17, 1.3, 6.6, 1.3, '#3a4048', { ao: .5 });
    ob.box(0, 13.5, -44, 150, 1.4, 6, '#3a3f48', { ao: .2 }); for (let x = -70; x <= 70; x += 14) ob.box(x, 6.4, -44, 2.2, 13, 2.4, '#30353d', { ao: .6 }); ob.lamp(0, 14.3, -41, 150, .14, .08, '#9fd8e8', .8); s.add(ob.mesh(h, { shadow: false }));
    const tr = new Batch(16); for (let i = 0; i < 4; i++) { tr.box(i * 7.6, 16, -44, 7.2, 3, 3.4, '#c9ccd0', { r: .3 }); tr.lamp(i * 7.6, 16.3, -42.2, 6.4, .8, .06, '#ffe6b0', 1.5); tr.lamp(i * 7.6, 15.2, -42.2, 6.4, .12, .06, PAL.cyan, 1.4); } const train = tr.mesh(h, { shadow: false }); train.position.set(-90, 0, 0); s.add(train);
    // midground and background: layered commercial blocks with lit windows, in cool blue haze
    const wm = windowsTex('#1d2a3c', ['#ffcf8a', '#ffb866', '#ffe6b8', '#8fe4ee'], 17, .2), tl: Tower[] = [];
    for (let i = 0; i < 26; i++) tl.push({ x: -120 + i * 9.6 + R() * 4, z: -60 - R() * 26, w: 5 + R() * 7, d: 7, h: 14 + Math.pow(R(), 1.7) * 36, tint: i % 3 ? '#6a7e98' : '#7a6a88' }); towers(h, tl, wm, '#2a3f58', .5);
    towers(h, Array.from({ length: 12 }, (_, i) => ({ x: -62 + i * 11 + R() * 3, z: -32 - R() * 6, w: 7 + R() * 5, d: 7, h: 9 + R() * 14, tint: '#4a5a70' })), windowsTex('#232f40', ['#ffcf8a', '#ffe6b8', '#ff9a78'], 29, .16), '#2a3f58', .25);

    // --- wires, signals, moving traffic, rain, puddle splashes ---
    const wires = new Wires(h, [-30, -18, -6, 6, 18, 30].flatMap(x => [{ a: [x, 6.2, -6.4] as [number, number, number], b: [x + 12, 6.4, -6.5] as [number, number, number], sag: .5 }, { a: [x, 5.7, -6.2] as [number, number, number], b: [x + 12, 5.9, -6.3] as [number, number, number], sag: .6 }]), '#0e1216'); s.add(wires.lines);
    const sig: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] = [new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, .3, .2), fog: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(.2, 1.6, .5), fog: false })]; const sg = new THREE.BoxGeometry(.3, .3, .1); own.push(sg, ...sig);
    for (const [x, m] of [[-6.4, sig[0]], [-6.4, sig[1]], [6.4, sig[0]], [6.4, sig[1]]] as const) { const e = new THREE.Mesh(sg, m); e.position.set(x, m === sig[0] ? 4.6 : 4.2, -5.9); s.add(e); const pole = new Batch(3); pole.box(x, 2.6, -6.1, .14, 5.2, .14, '#2a2e34'); pole.box(x, 4.4, -6, .5, 1, .3, '#15181c', { ao: 0 }); s.add(pole.mesh(h, { shadow: false })); }
    const rolling: THREE.Group[] = []; for (const [i, c, trim, dir, z] of [[0, '#c84940', PAL.amber, 1, -14.5], [1, '#2b6f9a', PAL.cyan, -1, -15.5], [2, '#d8742a', PAL.amber, 1, -16.2]] as const) { const jb = new Batch(30 + i); jeepney(jb, 0, 0, dir > 0 ? 0 : Math.PI, c, '#f4ecd8', trim, 2.2); const g = jb.mesh(h, { shadow: false }); g.position.set(-60 + i * 30, 0, z); s.add(g); rolling.push(g); }
    const lg = new THREE.BoxGeometry(.9, .3, .3), lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.0), fog: false }), cars = new THREE.InstancedMesh(lg, lm, 18); cars.frustumCulled = false; s.add(cars); own.push(lg, lm, cars);
    const sp = new Sprites(h, 320); const barriers = new THREE.Group(); const st: St = { sp, rolling, train, cars, sig, wires, barriers, seen: 0 }; S.set(h, st);
    const com = crowd(h, 41, [[-9, 4.4], [-10, 5.2], [9.4, 4.6], [10.2, 5.4]], (x, z) => Math.atan2(-x, -z * .4), .4); s.add(com);
    const o = new THREE.Object3D(), last = { t: 0 }, dripX = [-30, -23, -16, -9, 14, 21, 28];
    h.tick((t, still) => {
      const T = still ? 5 : t, dt = Math.min(.05, Math.max(0, t - last.t)); last.t = t; const k = still ? 0 : 1, q = h.quality === 'low' ? 0 : h.quality === 'medium' ? 1 : 2, hit = Math.min(1.4, h.hit);
      signs.rotation.z = Math.sin(T * 1.3) * .0025 * k; wires.update(T, still ? 0 : hit); rolling.forEach((g, i) => { g.position.x = -70 + (((T * (4 + i * 1.3) * k + i * 31) % 140) + 140) % 140 * (i === 1 ? -1 : 1) + (i === 1 ? 70 : 0); g.visible = q > 0 || i === 0; });
      train.position.x = -90 + ((T * 9 * k + 40) % 250); const green = Math.floor(T / 7) % 2 === 0; sig[0].color.setScalar(green ? .12 : 0).add(green ? new THREE.Color(0, 0, 0) : new THREE.Color(1.8, .3, .2)); sig[1].color.copy(green ? new THREE.Color(.2, 1.6, .5) : new THREE.Color(.04, .1, .06));
      const n = q === 0 ? 8 : 18; for (let i = 0; i < 18; i++) { const dir = i % 2 ? 1 : -1, x = -80 + ((i * 17.3 + T * (7 + i % 4) * dir * k) % 160 + 160) % 160; o.position.set(x, .55, -20.4 + (dir > 0 ? .9 : -.9) - (i % 3) * .5); o.scale.setScalar(i < n ? 1 : 0); o.updateMatrix(); cars.setMatrixAt(i, o.matrix); } cars.instanceMatrix.needsUpdate = true;
      if (!still && dt > 0) { const rate = q === 0 ? 1 : q === 1 ? 3 : 6; if (Math.random() < dt * rate) { const x = dripX[Math.floor(Math.random() * 7)] + (Math.random() - .5) * 3; sp.spawn(x, 2.9, -10.6, 0, -1, .2, .9, .07, '#bcd8e8', .7, -9); } if (q === 2 && Math.random() < dt * 5) sp.spawn(Math.random() * 40 - 20, 9, -5 + Math.random() * 10, 0, -9, 0, .8, .05, '#cfe4f0', .3, 0); }
      sp.update(dt);
    });
    h.view([0, 1.9, 9.6], [-1, 4.6, -11], 54);
  },
  reactions(h, level) {
    const st = S.get(h); if (!st || h.reducedMotion) return; const sp = st.sp, r = Math.random, n = h.scale([0, 14, 30, 52][level]);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, v = .8 + r() * (1.2 + level), x = (r() - .5) * 6; sp.spawn(x, .04, (r() - .5) * 2, Math.cos(a) * v, 1.6 + r() * 1.8, Math.sin(a) * v * .5, .7 + r() * .5, .08 + r() * .05, '#c8e0ee', .7, -10); }   // puddle splashes
    if (level >= 2) for (let i = 0; i < h.scale(18); i++) sp.spawn(-8 + r() * 16, .1, -2 + r() * 5, 2 + r() * 3, .6, (r() - .5), 1.8, .16, '#eee6d0', .8, -1.5);   // loose paper skids away
    if (level === 3) for (let i = 0; i < h.scale(30); i++) sp.spawn((r() - .5) * 18, .1, -1 + r() * 4, (r() - .5) * 4, 3 + r() * 3, (r() - .5) * 2, 1.2, .1, '#47BAC8', .9, -8);
  },
  preview: [
    { t: 0, eye: [-7, .6, 7.8], aim: [3, 1.3, -8], fov: 54 },       // down at the wet road, headlights streaking in the puddles
    { t: 3, eye: [-3.5, 1.4, 9.4], aim: [3, 2.4, -10], fov: 52 },
    { t: 6, eye: [-3, 2.6, 10.2], aim: [-7, 9, -24], fov: 52 },     // rising: the monument comes into frame
    { t: 8.6, eye: [-1, 2.4, 10.4], aim: [-8, 10, -24], fov: 50 },
    { t: 10.6, eye: [-4, 1.3, 8.8], aim: [-5, 4, -16], fov: 53 },
    { t: 12, eye: [-7, .6, 7.8], aim: [3, 1.3, -8], fov: 54 },
  ],
  thumb: { eye: [-1, 1.8, 9.4], aim: [-6, 8, -24], fov: 54 },
};
export default def;
void PAL;
