import * as THREE from 'three';
import { GLOW } from '../../ground';
import { rng, tex } from '../../paint';
import { dress, keyLight, lamp } from '../set';
import type { StageDef } from './types';

/** polished floor with the red-orange walkway lines of the reference */
function hall() {
  const R = rng(19), w = 2048, h = Math.round(w * 34 / 56), k = w / 56; return tex(w, h, g => { g.fillStyle = '#7f898e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 200; i++) { g.fillStyle = R() < .5 ? `rgba(40,50,58,${R() * .16})` : `rgba(210,222,228,${R() * .12})`; g.fillRect(R() * w, R() * h, 40 + R() * 300, 4 + R() * 30); } g.fillStyle = 'rgba(40,50,56,.5)'; for (let x = 0; x < 56; x += 2) g.fillRect(x * k, 0, 1.5, h); for (let y = 0; y < 34; y += 2) g.fillRect(0, y * k, w, 1.5); g.fillStyle = '#d8482a'; for (const z of [14.6, 23.2]) g.fillRect(0, z * k, w, .16 * k); for (let x = 2; x < 56; x += 8) g.fillRect(x * k, 0, .14 * k, 14.6 * k); });
}
const def: StageDef = {
  id: 'datacenter', name: 'The Data Center', location: 'Server hall, Quezon City', time: 'Always on', weather: 'Cold aisle, humming', models: ['/models/scenes/datacenter.glb'], ambience: 'hall', thumbnail: '/stages/datacenter.webp',
  build(h, [set]) {
    const s = h.scene; h.base('#0a1216', '#1c3038', .018); s.add(dress(set, h.own, { glow: 1.35 })); h.ground(hall(), 56, 34, -2, 1.15, { roughness: .4 });
    s.add(new THREE.HemisphereLight('#cfe6f0', '#38424a', 1.15), keyLight('#e6f4ff', 1.9, [5, 20, 9], 22)); for (const x of [-15, -5, 5, 15]) s.add(lamp('#d8efff', 32, 14, [x, 5.6, 0])); s.add(lamp('#38a8ff', 30, 12, [-8, 1.6, -6.4]), lamp('#38a8ff', 30, 12, [8, 1.6, -6.4]));
    // sparks out of the racks after a big hit
    const sg = new THREE.PlaneGeometry(.035, .22), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 2.4), side: THREE.DoubleSide, fog: false }), n = 84, w = new THREE.InstancedMesh(sg, sm, n), o = new THREE.Object3D(); w.frustumCulled = false; w.layers.enable(GLOW); w.visible = false; s.add(w); h.own.push(sg, sm, w); let from = -9;
    // blinking rack LEDs: three colours, each instanced mesh blinks by material intensity
    const lg = new THREE.BoxGeometry(.05, .05, .03), leds = ([[1.2, .1, .1], [.1, 1.3, .3], [.2, .8, 1.5]] as const).map((c, j) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), fog: false }), im = new THREE.InstancedMesh(lg, m, 28), q = new THREE.Object3D(), R = rng(70 + j); for (let i = 0; i < 28; i++) { q.position.set([-8.6, -3.4, 3.4, 8.6][i % 4] + (R() - .5) * 1.6, .7 + R() * 2.4, -5); q.updateMatrix(); im.setMatrixAt(i, q.matrix); } im.layers.enable(GLOW); s.add(im); h.own.push(m, im); return { m, c: new THREE.Color(...c) }; }); h.own.push(lg);
    h.tick((t, still) => { leds.forEach((l, j) => l.m.color.copy(l.c).multiplyScalar(still ? 1 : .35 + .65 * (Math.sin(t * (3.1 + j * 2.3) + j) > .2 ? 1 : 0))); });
    h.tick((t, still) => {
      if (h.hit > .9 && t - from > .9 && !still) from = t; const age = t - from; w.visible = age < .9 && !still; if (!w.visible) return; const c = Math.min(n, h.scale(n)); w.count = c;
      for (let i = 0; i < c; i++) { const side = i % 4, a = i * 2.399, v = 1.5 + i % 7 * .5, k = Math.max(0, age - i % 5 * .05), life = Math.max(0, 1 - k / .8), vx = Math.cos(a) * v, vy = Math.abs(Math.sin(a)) * v + 1; o.position.set([-8.6, -3.4, 3.4, 8.6][side] + vx * k, Math.max(.05, 2.4 + side % 2 * .5 + vy * k - 6.5 * k * k), -5.2 + Math.sin(a * 3) * k * 2); o.rotation.z = Math.atan2(vy - 13 * k, vx) - Math.PI / 2; o.scale.setScalar(life); o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.instanceMatrix.needsUpdate = true;
    });
    h.view([0, 1.9, 8.8], [0, 1.9, -6], 50);
  },
  // down the cold aisle: a slow dolly in with a gentle drift sideways and up
  preview: [
    { t: 0, eye: [-3.5, 1.7, 9.4], aim: [0, 1.9, -6], fov: 50 },
    { t: 3, eye: [-1, 2.2, 7.6], aim: [.5, 1.9, -6], fov: 50 },
    { t: 6, eye: [3.5, 2.4, 6.6], aim: [0, 2, -6], fov: 49 },
    { t: 9, eye: [.5, 1.9, 8.4], aim: [-.5, 1.9, -6], fov: 50 },
    { t: 12, eye: [-3.5, 1.7, 9.4], aim: [0, 1.9, -6], fov: 50 },
  ],
  thumb: { eye: [-1, 2, 8], aim: [.5, 1.9, -6], fov: 52 },
};
export default def;
