import * as THREE from 'three';
import { paint, rng } from '../paint';
import { GLOW } from '../ground';
import { Flow, type Kind } from './roads';

export const glowMat = (k = 2, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k), side: THREE.DoubleSide, ...o });
const TINTS: Record<Kind, string[]> = { jeep: ['#c8372c', '#e0a030', '#2f6fa8', '#3f8a5a', '#d8d2c0', '#8a3a6a'], trike: ['#2f6fa8', '#c8372c', '#3f8a5a', '#e0a030'], bus: ['#e8e2d0', '#d6b24a', '#4a7fa8'], car: ['#c9cdd0', '#2a2f38', '#8a2f2a', '#5a7a94', '#e8e4da', '#3a4a44'], moto: ['#c8372c', '#2a2f38', '#2f6fa8', '#d6b24a'] };

/** Draws the vehicles that `Flow` drives. */
export class Traffic {
  readonly group = new THREE.Group(); readonly flow = new Flow(); private sets = new Map<Kind, THREE.InstancedMesh[]>(); private o = new THREE.Object3D();
  constructor(parts: Map<string, THREE.Mesh>, seed = 5) {
    const R = rng(seed), n = new Map<Kind, number>(); for (const c of this.flow.cars) n.set(c.kind, (n.get(c.kind) ?? 0) + 1);
    for (const [k, count] of n) {
      const ms = (['paint', 'rest', 'glow'] as const).map(q => { const m = new THREE.InstancedMesh(parts.get(`${k}_${q}`)!.geometry, q === 'glow' ? glowMat(3) : paint({ vertexColors: true, roughness: .5 }, { strength: .6 }), count); m.userData.shared = true; m.frustumCulled = false; m.castShadow = q !== 'glow'; if (q === 'glow') m.layers.enable(GLOW); this.group.add(m); return m; });
      for (let i = 0; i < count; i++) ms[0].setColorAt(i, new THREE.Color(TINTS[k][Math.floor(R() * TINTS[k].length)])); this.sets.set(k, ms);
    }
  }
  busy = () => this.flow.busy();
  update(dt: number, go: number) {
    this.flow.update(dt, go); const { o } = this;
    for (const c of this.flow.cars) { o.position.set(c.x, 0, c.z); o.rotation.y = Math.atan2(c.dx, c.dz); o.scale.setScalar(c.off ? 0 : 1); o.updateMatrix(); for (const m of this.sets.get(c.kind)!) m.setMatrixAt(c.i, o.matrix); }
    for (const ms of this.sets.values()) for (const m of ms) m.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const ms of this.sets.values()) for (const m of ms) { (m.material as THREE.Material).dispose(); m.dispose(); } }
}
