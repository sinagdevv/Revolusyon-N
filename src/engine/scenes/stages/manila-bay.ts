import * as THREE from 'three';
import { rng } from '../../paint';
import { keyLight, lamp } from '../set';
import { Batch } from './parts/batch';
import { Sprites } from './parts/fx';
import { promenadeTex } from './parts/ground';
import { Palms, bench, bicycle, crowd, flag, lampPost, palmTrunk, person, looks, plate, signTex } from './parts/props';
import { domeDir, domeMesh, sunsetSky, towers, water, windowsTex, type Tower } from './parts/sky';
import type { StageDef, StageHost } from './types';

/** AFTERGLOW — Manila Bay baywalk at 5:47 PM. Built entirely from code; see docs/STAGE_ART_DIRECTION.md. */
const PAL = { amber: '#F49A52', peach: '#FFC18A', coral: '#C85F50', teal: '#285A63', twilight: '#313D59', navy: '#172334' };
const SUN_U = .4396, SUN_V = .196;
interface St { sp: Sprites; birds?: THREE.InstancedMesh; boats: THREE.Group[]; ship: THREE.Group; far: THREE.Object3D[]; water: ReturnType<typeof water>; tier: number; seen: number }
const S = new WeakMap<StageHost, St>();

function ship(host: StageHost, seed: number, len: number) {
  const R = rng(seed), b = new Batch(seed), L = len, hull = '#1c2535';
  b.box(0, 1.5, 0, L, 3, 9, hull, { ao: .1 }); b.box(L / 2, 1.5, 0, 6.4, 3, 6.4, hull, { ry: Math.PI / 4, ao: .1 }); b.box(L * .38, 6, 0, 6, 7, 7.4, '#cfc6b4', { r: .3 }); b.box(L * .38, 10.5, 0, 4.6, 2.4, 6.6, '#d8d0bc', { r: .2 }); b.box(L * .38, 3.5, 0, L * .02, .6, 8.3, '#8a3a2e');
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const cols = ['#8a3a2e', '#2f5a6a', '#b08a3a', '#4a5a6a', '#c0c0b8']; b.box(-L * .38 + i * 6.6, 4.4 + (j % 2) * 2.5, (R() - .5) * 3, 6, 2.4, 2.6, cols[Math.floor(R() * 5)], { jit: .12 }); }
  b.lamp(L * .38 + 2.4, 10.6, 0, .12, .9, 5.4, '#ffd89a', 1.6); b.lamp(-L * .3, 7.6, 0, .3, .3, .3, '#ff3a2a', 2.4); for (let i = 0; i < 5; i++) b.lamp(L * .38 + 3.1, 6.2 + (i % 2) * 1.8, -2.5 + i * 1.3, .1, .5, .5, '#ffe0a0', 1.4);
  return b.mesh(host, { shadow: false });
}
function banca(host: StageHost, seed: number) {
  const b = new Batch(seed); b.box(0, .5, 0, 5.2, .8, 1.1, '#2a2f3c', { r: .3 }); b.box(2.9, .85, 0, 1.6, .5, .5, '#2a2f3c', { r: .2, rz: .5 }); for (const s of [-1, 1]) { b.cyl(0, .35, s * 2.3, .09, .09, 5.4, '#6a5a44', { rx: 0, rz: Math.PI / 2, seg: 5 }); b.box(-1.5, .9, s * 1.2, .08, .08, 2.4, '#6a5a44', { ry: 0 }); b.box(1.5, .9, s * 1.2, .08, .08, 2.4, '#6a5a44'); }
  b.box(-.4, 2.1, 0, .08, 2.8, .08, '#6a5a44'); b.box(-.4, 1.9, 0, .06, 2, 1.8, '#d8c8a8', { r: 0, jit: .12 }); b.lamp(1.8, 1.3, 0, .2, .26, .2, '#ffc070', 1.8); return b.mesh(host, { shadow: false });
}
function crane(b: Batch, x: number, z: number, h: number, ry: number) {
  const c = '#262c3a', P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  for (const sx of [-6, 6]) for (const sz of [-5, 5]) b.box(...P(sx, h / 2, sz), 1, h, 1, c, { ry, ao: 0 }); b.box(...P(0, h, 0), 14, 1.4, 12, c, { ry, ao: 0 }); b.box(...P(-4, h + 4, 0), 1.2, 8, 1.2, c, { ry, ao: 0 }); b.box(...P(10, h + 1.2, 0), 36, 1.2, 1.2, c, { ry, ao: 0 }); b.box(...P(-18, h + 1.2, 0), 14, 1.2, 1.2, c, { ry, ao: 0 }); b.box(...P(0, h * .55, 0), .5, h * .9, .5, c, { ry, ao: 0, rz: .0 }); b.lamp(...P(26, h + 2, 0), .6, .6, .6, '#ff3a2a', 3); b.lamp(...P(-4, h + 8.4, 0), .6, .6, .6, '#ff3a2a', 3);
}

const def: StageDef = {
  id: 'manila-bay', name: 'AFTERGLOW', location: 'Manila Bay, Manila', time: '5:47 PM', weather: 'Clear after light rainfall', models: [], ambience: 'manila_bay', thumbnail: '/stages/manila-bay.webp', music: 'slow, spacious, melancholic; sunset warmth',
  build(h) {
    const s = h.scene, R = rng(404), own = h.own;
    const skyTex = sunsetSky({ top: '#2b3652', mid: '#7a6a82', low: '#e08a6a', hor: '#ffbf84', clouds: ['#f49a52', '#ffc18a', '#c85f50', '#ffd8a8', '#d8785a'], sunU: SUN_U, sunV: SUN_V });
    const dome = domeMesh(skyTex); h.base('#d89a78', '#d08a6c', .0085, dome); // dome's map is disposed by the host
    const sun = domeDir(SUN_U, SUN_V), wtr = water(h, skyTex, sun, { y: -2.6, wallZ: -6.7, deep: '#1d4650', far: '#f0a878' });
    h.ground(promenadeTex(), 60, 26, 7, .85, { roughness: .8 });
    // light: low amber sun from the side-back, cool sky fill, warm bounce from the paving
    s.add(new THREE.HemisphereLight('#b4c0dc', '#f0b080', 1.35), keyLight('#ffa860', 2.7, [22, 14, -8], 26));
    const fill = new THREE.DirectionalLight('#8fb0d8', .45); fill.position.set(-8, 6, 20); s.add(fill);
    s.add(lamp('#ffd7a0', 22, 11, [-14.5, 2.8, -3]), lamp('#ffb070', 26, 10, [14, 2.2, -3.2]), lamp('#6fe0e8', 12, 8, [-17, 1.8, -4.4]));

    // --- L2/L1 edge: seawall, railing, lamps, vendors, benches, bikes ---
    const b = new Batch(3), wz = -6.35;
    b.box(0, .2, wz, 90, .4, .7, '#a39a8c', { r: .06, ao: .2 }); b.box(0, -1.25, wz - .15, 90, 2.9, .55, '#6e6a64', { ao: .5 }); b.box(0, .02, wz + .55, 90, .08, .5, '#8a8274', { r: .03 }); b.box(0, -2.05, wz - .4, 90, .9, .9, '#5a574f', { ao: .6 });
    b.lamp(0, .1, wz + .38, 90, .035, .035, '#47BAC8', 1.0); // restrained cyan edge light
    for (let x = -44; x <= 44; x += 1.8) { b.box(x, .7, wz + .15, .06, .6, .06, '#d8d4c8', { r: .02, jit: .1 }); b.ball(x, 1.03, wz + .15, .05, '#d8d4c8', { seg: 5 }); }
    b.box(0, .98, wz + .15, 90, .05, .05, '#d8d4c8'); b.box(0, .6, wz + .15, 90, .035, .035, '#d8d4c8');
    for (const x of [-17.5, -9.2, 9.4, 17.8, 28, -28, 38, -38]) lampPost(b, x, -5.2, 5.4, .9, Math.PI, '#ffe6b8', '#3a424c', 2.4);
    for (const [x, z, ry] of [[-12.5, -4.2, Math.PI], [-3.5, -4.9, Math.PI], [4.2, -4.8, Math.PI], [12, -4.4, Math.PI], [22, -4.4, Math.PI]] as const) bench(b, x, z, ry);
    bicycle(b, 6.6, -5.55, 1.5, '#3f8a6a'); bicycle(b, 7.3, -5.45, 1.7, '#c8372c'); bicycle(b, -7.2, -5.5, 1.6, '#2f6fa8');
    // snack vendors: a cart with a striped umbrella each side
    for (const [x, z, c1] of [[-15.6, -2.6, '#c85f50'], [15.2, -3.0, '#f49a52']] as const) {
      b.box(x, .62, z, 1.6, .75, .9, '#d8d0bc', { r: .06 }); b.box(x, 1.12, z, 1.7, .08, 1, '#8a8a8a'); b.box(x, .3, z, 1.5, .1, .8, '#3a3a40'); for (const sx of [-.65, .65]) b.cyl(x + sx, .18, z + .45, .18, .18, .08, '#14161a', { rx: Math.PI / 2, seg: 8 }); b.cyl(x, 2.0, z - .3, .03, .03, 1.9, '#9a9a9a', { seg: 5 });
      for (let i = 0; i < 8; i++) b.cyl(x, 2.78, z - .3, 0, 1.55, .5, i % 2 ? c1 : '#f4ecd8', { seg: 8, ry: i * .39, jit: .04, ao: 0 }); b.lamp(x, 1.2, z + .5, 1.2, .1, .05, '#ffd890', 2); b.lampBall(x + .5, 2.2, z - .1, .09, '#ffe6b0', 2.2);
    }
    const pa = looks(R); person(b, -14.8, -2.7, .5, pa, 0); person(b, 14.4, -3.1, -.5, looks(R), 0);
    // vendors' stool + small plastic tables
    for (const [x, z] of [[-17.2, -2.2], [-17.6, -1.2], [17.4, -2.0]] as const) b.box(x, .22, z, .32, .44, .32, '#3a6ea8', { r: .03 });
    // info sign post (small LED sign, cyan)
    b.box(-11.2, 1.2, -5.3, .1, 2.4, .1, '#2a2e34'); b.box(-11.2, 2.5, -5.3, 1.7, .9, .12, '#14181e', { r: .04 });
    const base = b.mesh(h); s.add(base);
    const sign = plate(h, signTex('BAYWALK  5:47 PM', 'HIGH TIDE 6:12 PM  -  29 C  -  CLEAR', '#0b1620', '#7fe4ee', { w: 640, h: 200, border: '#2a8a98', weight: 400 }), 1.55, .7, [-11.2, 2.5, -5.2], 0, 1.05); s.add(sign);

    // flags on tall poles
    const fl: ((t: number, k?: number) => void)[] = [];
    for (const x of [-4.2, 20.2, -25]) { const pb = new Batch(9); pb.cyl(x, 3.4, -5.9, .035, .045, 6.8, '#c8c4b8', { seg: 5 }); pb.ball(x, 6.85, -5.9, .07, '#e0b060', { seg: 5 }); s.add(pb.mesh(h)); const f = new THREE.Group(); fl.push(flag(h, x + .04, 6.3, -5.9, ['#2a4f94', '#c24038', '#f4f0e6'])); void f; }

    // --- palms ---
    const pb2 = new Batch(5), crowns: [number, number, number][] = [];
    for (const [x, z, ht, lean] of [[-9.6, -3.2, 8.4, -1.4], [-19.5, -4.6, 9.2, 1.2], [13.4, -4.4, 8.6, .8], [20.5, -3.4, 7.6, -1.1], [-24.5, -3.6, 8.4, 1.0], [31, -4.8, 9.4, -.8], [4.6, -5.1, 7.6, .6], [-13, 5.2, 9.4, 1.8]] as const) { const t = palmTrunk(pb2, x, z, ht, lean, R); crowns.push([t[0], t[1] - .15, t[2]]); }
    s.add(pb2.mesh(h)); const palms = new Palms(h, crowns, 7, '#27502f');

    // --- spectators: small groups at the flanks, facing the fight ---
    const face = (x: number, z: number) => Math.atan2(-x, -z * .4);
    s.add(crowd(h, 21, [[-8.2, 1.2], [-8.9, 2.0], [-7.6, 2.4], [-9.8, 1.0], [-10.4, 2.1], [-8.6, -.6]], face, .45), crowd(h, 22, [[8.4, 1.5], [9.2, .6], [8.0, 2.6], [10.1, 1.9], [9.6, 3.1]], face, .45), crowd(h, 23, [[-17, 2], [-18, 1], [-16.2, 3]], face, .2), crowd(h, 24, [[16, 2.5], [17.2, 1.4]], face, .2));
    // distant strollers on the promenade (static figures; their sway is cheap)
    const strol = new Batch(30); for (const x of [-30, -26.5, -24, 24, 27, 33, 36]) person(strol, x + R(), -3.2 + R() * 1.6, R() * 6, looks(R)); s.add(strol.mesh(h, { shadow: false }));

    // --- midground: boats, ships, skyline, port cranes, distant boulevard ---
    const boats: THREE.Group[] = []; for (let i = 0; i < 4; i++) { const g = banca(h, 40 + i); g.position.set(-30 + i * 22 + R() * 6, -2.5, -22 - R() * 22); g.rotation.y = R() * .6 - .3 + (i % 2 ? Math.PI : 0); s.add(g); boats.push(g); }
    const sh = ship(h, 50, 120); sh.position.set(-60, -3.4, -78); sh.scale.setScalar(.9); s.add(sh); const sh2 = ship(h, 51, 70); sh2.position.set(70, -3.4, -64); sh2.scale.setScalar(.8); sh2.rotation.y = Math.PI; s.add(sh2);
    const wm = windowsTex('#232c48', ['#ffcf8a', '#ffb866', '#ffe6b8', '#8fe4ee'], 11, .16), wm2 = windowsTex('#2e3652', ['#ffcf8a', '#ffb866', '#ffe6b8'], 13, .12), tl: Tower[] = [];
    for (let i = 0; i < 30; i++) { const x = -158 + i * 4.2 + R() * 3 + (i > 17 ? 28 : 0), hh = 10 + Math.pow(R(), 1.8) * 34 + (i % 7 === 0 ? 14 : 0); tl.push({ x, z: -96 - R() * 18, w: 4 + R() * 6, d: 5 + R() * 5, h: hh, tint: '#68709a', crown: R() < .2 ? 'spire' : R() < .3 ? 'step' : 'flat' }); }
    towers(h, tl, wm, '#e69a78', .45); towers(h, Array.from({ length: 16 }, (_, i) => ({ x: -140 + i * 7.8 + R() * 4, z: -84, w: 3 + R() * 5, d: 5, h: 6 + R() * 14, tint: '#8a8cae' })), wm2, '#e69a78', .3);
    // LED towers: a few buildings with cyan LED crowns
    const led = new Batch(66); for (const [x, hh] of [[-72, 40], [-50, 32], [-104, 46]] as const) { led.lamp(x, hh + 1.5, -92, 8, .35, .2, '#47BAC8', 1.3); led.lamp(x + 4.1, hh / 2, -91.8, .2, hh, .2, '#47BAC8', .9); } s.add(led.mesh(h, { shadow: false }));
    const cr = new Batch(70); crane(cr, 62, -88, 28, 0); crane(cr, 92, -92, 30, .1); crane(cr, 120, -90, 26, -.1); s.add(cr.mesh(h, { shadow: false }));
    // far boulevard: moving car lights along the reclaimed shore strip (left)
    const road = new Batch(72); road.box(-90, -.4, -78, 130, .5, 5, '#2a2c34', { ao: 0 }); s.add(road.mesh(h, { shadow: false }));
    const cg = new THREE.BoxGeometry(.7, .35, .35), cm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.0), fog: false }), cars = new THREE.InstancedMesh(cg, cm, 16); cars.frustumCulled = false; s.add(cars); own.push(cg, cm, cars);
    // birds
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.45, 0, 0, 0, .05, .1, 0, 0, -.1, .45, 0, 0, 0, .05, .1, 0, 0, -.1]), 3)); bg.setIndex([0, 1, 2, 3, 5, 4]); const bm = new THREE.MeshBasicMaterial({ color: '#2a2a3a', side: THREE.DoubleSide, fog: false }), birds = new THREE.InstancedMesh(bg, bm, 12); birds.frustumCulled = false; s.add(birds); own.push(bg, bm, birds);

    const sp = new Sprites(h, 260), spG = new Sprites(h, 60, true); void spG;
    const st: St = { sp, birds, boats, ship: sh, far: [sh2], water: wtr, tier: 2, seen: 0 }; S.set(h, st);
    // atmosphere: faint warm haze mote layer, always a few
    const o = new THREE.Object3D(), last = { t: 0 };
    h.tick((t, still) => {
      const T = still ? 3 : t, dt = Math.min(.05, Math.max(0, t - last.t)); last.t = t; const q = h.quality === 'low' ? 0 : h.quality === 'medium' ? 1 : 2, hit = Math.min(1.4, h.hit), k = still ? 0 : 1;
      wtr.u.uT.value = T; wtr.u.uHit.value = hit; wtr.u.uCalm.value = q === 0 ? .6 : 1; palms.update(T, still ? 0 : q === 0 ? .6 : 1, still ? 0 : hit); fl.forEach(f => f(T, still ? .15 : 1)); sign.visible = true;
      boats.forEach((g, i) => { g.visible = q > 0 || i < 2; g.position.y = -2.5 + Math.sin(T * .8 + i * 1.7) * .06 * k - .0; g.rotation.z = Math.sin(T * .6 + i) * .035 * k; g.position.x += (still ? 0 : (i % 2 ? -.12 : .1)) * dt; });
      sh.position.x = -60 + ((T * .5) % 220) * k + (still ? 40 : 0); sh2.position.x = 70 - ((T * .35) % 200) * k; sh.visible = sh2.visible = true;
      for (let i = 0; i < 16; i++) { const dir = i % 2 ? 1 : -1, x = -150 + ((i * 13.7 + T * (3 + i % 3) * dir * k) % 130 + 130) % 130 + 0; o.position.set(-150 + (x + 150) % 130 + 0, 0, -78.2 + (dir > 0 ? .8 : -.8)); o.scale.setScalar(q === 0 && i > 7 ? 0 : 1); o.rotation.y = 0; o.updateMatrix(); cars.setMatrixAt(i, o.matrix); } cars.instanceMatrix.needsUpdate = true;
      const nb = q === 0 ? 0 : q === 1 ? 5 : 12; for (let i = 0; i < 12; i++) { const a = T * (.05 + i % 3 * .02) + i * 1.9, r = 40 + i * 4; o.position.set(Math.sin(a) * r * 1.1 - 10, 14 + (i % 5) * 2.6 + Math.sin(T * 2 + i) * .5, -60 - Math.cos(a) * 15); o.rotation.set(0, Math.cos(a) > 0 ? 0 : Math.PI, Math.sin(T * 9 + i * 2) * .5 * k); o.scale.setScalar(i < nb ? .9 : 0); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); } birds.instanceMatrix.needsUpdate = true;
      // ambient: drifting golden motes (high) and the odd loose leaf along the ground
      if (!still && dt > 0) { if (q === 2 && Math.random() < dt * 3) sp.spawn(R() * 30 - 15, .4 + R() * 2.6, -4 + R() * 12, .2, .06, -.1, 5, .05, '#ffd7a0', .45, 0); if (q > 0 && Math.random() < dt * .5) sp.spawn(-18 + Math.random() * 6, .08, 4 + Math.random() * 3, 1.2 + Math.random(), .2, -.2, 4, .07, '#8a7a4a', .7, -2); }
      sp.update(dt);
    });
    h.view([0, 1.9, 9.6], [0, 2.5, -10], 50);
  },
  reactions(h, level) {
    const st = S.get(h); if (!st || h.reducedMotion) return; const sp = st.sp, n = h.scale([0, 10, 26, 48][level]), r = Math.random, leaf = ['#6f9a4a', '#8a7a4a', '#c8a050'];
    for (let i = 0; i < n; i++) { const a = r() * 6.28, v = .6 + r() * (1 + level * .8); sp.spawn((r() - .5) * 5, .05, (r() - .5) * 2, Math.cos(a) * v, .6 + r() * level, Math.sin(a) * v * .5, .9 + r() * .8, .22 + r() * .12, '#d8c0a0', .35, -1); }
    if (level >= 2) { for (let i = 0; i < h.scale(18); i++) { const c = leaf[i % 3]; sp.spawn(-9 + r() * 18, 3 + r() * 5, -3 + r() * 5, (r() - .5) * 2, -.3, (r() - .5), 2.4, .1, c, .8, -.5); }
      for (let i = 0; i < h.scale(30); i++) { const x = (r() - .5) * 12; sp.spawn(x, -.4, -6.4, (r() - .5) * 1.2, 2.4 + r() * 2.5, 1.2 + r(), 1.1, .12 + r() * .08, '#e8f4f6', .75, -9); } }
    if (level === 3) for (let i = 0; i < h.scale(40); i++) { const x = (r() - .5) * 16; sp.spawn(x, -.4, -6.4, (r() - .5) * 2, 4.5 + r() * 3, 1.4 + r() * 1.5, 1.5, .16, '#f4fbff', .8, -9); }
  },
  quality: { low: h => { const st = S.get(h); if (st) st.tier = 0; }, medium: h => { const st = S.get(h); if (st) st.tier = 1; }, high: h => { const st = S.get(h); if (st) st.tier = 2; } },
  // from the railing at the water's edge, past the silhouetted palm, out to the open ground with the sun and bay behind
  preview: [
    { t: 0, eye: [-13.6, 1.35, -3.9], aim: [-2, 2.6, -30], fov: 54 },
    { t: 3, eye: [-10.2, 1.5, 2.6], aim: [-2, 3.0, -14], fov: 52 },
    { t: 6, eye: [-3.2, 1.8, 8.6], aim: [0, 3.0, -9], fov: 50 },
    { t: 8.5, eye: [4.8, 2.0, 9.6], aim: [1, 3.1, -9], fov: 50 },
    { t: 10.5, eye: [-3, 1.5, 3.4], aim: [-4, 2.8, -20], fov: 53 },
    { t: 12, eye: [-13.6, 1.35, -3.9], aim: [-2, 2.6, -30], fov: 54 },
  ],
  thumb: { eye: [-6.5, 1.7, 8.2], aim: [2, 3.2, -10], fov: 52 },
};
export default def;
