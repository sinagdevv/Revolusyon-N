import * as THREE from 'three';
import { GLOW } from '../../ground';
import { paint, rng, tex } from '../../paint';
import { nightSky } from '../barangay';
import { dress, keyLight, lamp } from '../set';
import { glowMat } from '../traffic';
import { kantoDetail, kantoRoad } from './kanto-detail';
import { kantoLife } from './kanto-life';
import type { StageDef } from './types';

const def: StageDef = {
  id: 'kanto', name: 'Kanto ni Mang Romy', location: 'Kanto ni Mang Romy, Sampaloc', time: 'Evening', weather: 'Warm, smoke on the air', models: ['/models/scenes/kanto.glb', '/models/scenes/traffic.glb'], ambience: 'night', thumbnail: '/stages/kanto.webp',
  build(h, [set, traf]) {
    const s = h.scene; h.base('#20414a', '#2c5058', .014, nightSky('#12303a', '#34646a', '#b07a5a')); s.add(dress(set, h.own, { glow: 1.15 })); h.ground(kantoRoad(), 70, 60, -14, .35); kantoDetail(h); kantoLife(h);
    s.add(new THREE.HemisphereLight('#7fb0bc', '#50302c', .85), keyLight('#ff9d6a', 1.9, [-18, 16, 14], 24), lamp('#ff8a3c', 55, 11, [9.6, 1.9, -4.8]), lamp('#ffc070', 40, 13, [-11, 2.6, -5]), lamp('#ff5a4a', 24, 12, [10.2, 5.4, -5]), lamp('#5fd0e0', 26, 14, [-6, 4, -12]), lamp('#ffb060', 40, 16, [1, 4, -20]));
    const parts = new Map<string, THREE.Mesh>(); traf?.traverse(o => { if ((o as THREE.Mesh).isMesh) parts.set(o.name, o as THREE.Mesh); }); const body = paint({ vertexColors: true, roughness: .5 }, { strength: .6 }), glow = glowMat(2.4); h.own.push(body, glow);
    for (const [k, c, x, z, ry] of [['jeep', '#d8d4c6', -3.6, -6.3, 1.32], ['trike', '#c8372c', 15.4, -4.2, -1.9], ['trike', '#2f6fa8', -13.6, -4.4, 1.9], ['trike', '#3f8a5a', -16.4, -4.7, 1.75], ['jeep', '#c8372c', 1.9, -19, 0], ['car', '#c9cdd0', -1.9, -27, Math.PI], ['bus', '#d6b24a', 2, -36, 0], ['moto', '#d6b24a', 5.2, -5.4, .5]] as const) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; if (z > -7) h.jump.push(g); for (const q of ['paint', 'rest', 'glow']) { const src = parts.get(`${k}_${q}`); if (!src) continue; let mt: THREE.Material = body; if (q === 'glow') mt = glow; if (q === 'paint') { const p = paint({ vertexColors: true, color: c, roughness: .5 }, { strength: .6 }); h.own.push(p); mt = p; } const m = new THREE.Mesh(src.geometry, mt); m.userData.shared = true; m.castShadow = m.receiveShadow = q !== 'glow'; if (q === 'glow') m.layers.enable(GLOW); g.add(m); } s.add(g);
    }
    // smoke off the grill
    const st = tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,205,160,.4)'); r.addColorStop(1, 'rgba(200,190,190,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), sg = new THREE.PlaneGeometry(1, 1), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }), w = new THREE.InstancedMesh(sg, sm, 14), o = new THREE.Object3D(); w.frustumCulled = false; s.add(w); h.own.push(st, sg, sm, w);
    h.tick((t, still) => { const n = 14; for (let i = 0; i < n; i++) { const a = ((still ? 0 : t) * .13 + i / n) % 1; o.position.set(9.4 + Math.sin(i * 2.1) * .8 + a * 1.4, 1.1 + a * 3.6, -5.7); o.scale.setScalar((.6 + a * 2.4) * Math.sin(a * Math.PI)); o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.count = Math.max(5, Math.min(n, h.scale(n))); w.instanceMatrix.needsUpdate = true; });
    h.view([.6, 1.9, 9.4], [.8, 2.3, -8], 50);
  },
  // a slow orbit past the grill smoke: starts left by the trikes, drifts right, rising slightly
  preview: [
    { t: 0, eye: [-5.5, 1.8, 9.6], aim: [.5, 2.3, -8], fov: 50 },
    { t: 3, eye: [-1.5, 2.1, 9], aim: [1.5, 2.4, -8], fov: 50 },
    { t: 6, eye: [4, 2.4, 8.8], aim: [2, 2.4, -8], fov: 49 },
    { t: 9, eye: [-.5, 1.9, 9.6], aim: [.5, 2.3, -8], fov: 50 },
    { t: 12, eye: [-5.5, 1.8, 9.6], aim: [.5, 2.3, -8], fov: 50 },
  ],
  thumb: { eye: [-1, 1.9, 9], aim: [1.5, 2.4, -8], fov: 52 },
};
export default def;
