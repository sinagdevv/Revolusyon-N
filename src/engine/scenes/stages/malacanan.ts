import * as THREE from 'three';
import { GLOW } from '../../ground';
import { rng, tex } from '../../paint';
import { nightSky } from '../barangay';
import { dress, keyLight, lamp } from '../set';
import type { StageDef } from './types';

/** pale stone slabs with a dark band where the fight happens */
function paving() {
  const R = rng(9), w = 2048, h = Math.round(w * 44 / 60), k = w / 60; return tex(w, h, g => { g.fillStyle = '#6d6f6a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 44; y += 1.1) for (let x = -1 + ((y / 1.1) & 1) * .8; x < 60; x += 1.6) { const v = 96 + R() * 34; g.fillStyle = `rgb(${v},${v * .99},${v * .92})`; g.fillRect(x * k + 1.5, y * k + 1.5, 1.6 * k - 3, 1.1 * k - 3); } g.fillStyle = 'rgba(60,84,80,.55)'; for (const z of [20.5, 27.2]) g.fillRect(0, z * k, w, .35 * k); });
}
const def: StageDef = {
  id: 'malacanan', name: 'Malacañan Palace', location: 'Malacañan Palace, Manila', time: 'Night', weather: 'Still and warm', models: ['/models/scenes/malacanan.glb'], ambience: 'night', thumbnail: '/stages/malacanan.webp',
  build(h, [set]) {
    const s = h.scene; h.base('#0f2833', '#17404a', .011, nightSky('#0a1c28', '#174450', '#4a8482')); s.add(dress(set, h.own, { glow: 1.5 })); h.ground(paving(), 60, 44, -2, .7);
    s.add(new THREE.HemisphereLight('#6fa6b4', '#4a3428', .75), keyLight('#9fd0dc', 1.5, [16, 22, 16], 26)); for (const x of [-17, -8.5, 0, 8.5, 17]) s.add(lamp('#ffb45a', 34, 15, [x, 2.4, -8.6])); s.add(lamp('#ffd08a', 34, 20, [0, 8.5, -3]), lamp('#6fe0e8', 16, 8, [-8.5, 1.6, -5.6]));
    // the fountain: water thrown up from the bowl, falling back in arcs
    const g = new THREE.PlaneGeometry(.05, .2), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, 1.15, 1.2), side: THREE.DoubleSide }), n = 170, w = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); w.frustumCulled = false; w.layers.enable(GLOW); s.add(w); h.own.push(g, m, w);
    h.tick((t, still) => { const c = Math.min(n, h.scale(n)); w.count = c; for (let i = 0; i < c; i++) { const top = i % 3 === 0, a = i * 2.39996, k = ((still ? 0 : t) * (top ? .8 : .95) + i * .618) % 1, r = top ? k * .55 : 1.12 + k * .55, up = still ? 1 : 1 + h.hit * .75, y = top ? 2.55 + 3.2 * k * (1 - k) * 1.3 * up - k * .75 : 1.78 - 1.15 * k * k + (up - 1) * k * (1 - k) * 2; o.position.set(-8.5 + Math.cos(a) * r, y, -7 + Math.sin(a) * r); o.rotation.y = -a; o.updateMatrix(); w.setMatrixAt(i, o.matrix); } w.instanceMatrix.needsUpdate = true; });
    // a flag that ripples on its pole, and the fountain water shimmering
    const fg = new THREE.PlaneGeometry(1.5, .9, 1, 1).translate(.75, 0, 0), fm = new THREE.MeshBasicMaterial({ color: '#c8323c', side: THREE.DoubleSide }), flag = new THREE.Mesh(fg, fm), pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 5, 6), new THREE.MeshBasicMaterial({ color: '#8a8f94' }));
    flag.position.set(13.2, 6.7, -7.4); pole.position.set(13.2, 4.6, -7.4); s.add(flag, pole); h.own.push(fg, fm, pole.geometry, pole.material as THREE.Material);
    h.tick((t, still) => { const T = still ? 0 : t; flag.rotation.y = Math.sin(T * 2.1) * .22; flag.rotation.z = Math.sin(T * 3.3 + 1) * .05; flag.scale.y = 1 + Math.sin(T * 5.1) * .06; m.color.setRGB(.75, 1.15, 1.2).multiplyScalar(1 + .15 * Math.sin(T * 7)); });
    h.view([0, 1.9, 9.6], [0, 3.7, -10], 56);
  },
  // a slow lateral track along the forecourt, rising a little as it passes the fountain, then back
  preview: [
    { t: 0, eye: [-6, 1.7, 9.4], aim: [-1, 3.6, -10], fov: 54 },
    { t: 3, eye: [-3.2, 2.2, 7.4], aim: [-.5, 3.4, -10], fov: 52 },
    { t: 6, eye: [3.8, 2.7, 7.2], aim: [1, 3.5, -10], fov: 52 },
    { t: 9, eye: [-0.5, 1.9, 9.8], aim: [-.5, 3.7, -10], fov: 56 },
    { t: 12, eye: [-6, 1.7, 9.4], aim: [-1, 3.6, -10], fov: 54 },
  ],
  thumb: { eye: [-2, 1.8, 9], aim: [-1, 3.4, -10], fov: 56 },
};
export default def;
