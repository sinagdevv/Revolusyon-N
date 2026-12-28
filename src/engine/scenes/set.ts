import * as THREE from 'three';
import { paint } from '../paint';
import { GLOW } from '../ground';
import { signSheets } from '../sheets';
import { glowMat } from './traffic';

type Own = { dispose(): void }[];
/** Gives a Blender-built street set its painted materials. Mesh names come from the Kits in tools/blender/street.py. */
export function dress(src: THREE.Object3D, own: Own, { glow = 1.5, shadows = true } = {}) {
  const root = src.clone(), wall = paint({ vertexColors: true }), { h, v } = signSheets(), G = (k: number, o = {}) => { const m = glowMat(k, o); own.push(m); return m; }; own.push(wall);
  const lit: Record<string, () => THREE.Material> = { glow: () => G(glow), signsH: () => G(.8, { map: h }), signsV: () => G(1, { map: v }) };
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; o.userData.shared = true; const l = lit[m.name]; if (l) { m.material = l(); m.layers.enable(GLOW); } else { m.material = wall; m.receiveShadow = true; m.castShadow = shadows && m.name !== 'wires'; } });
  return root;
}
/** one directional light with a shadow map that covers a box round the origin */
export function keyLight(color: string, power: number, from: [number, number, number], half: number) {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...from); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 90 }); l.shadow.bias = -.0006; l.shadow.normalBias = .05; return l;
}
export function lamp(color: string, power: number, reach: number, at: [number, number, number]) { const p = new THREE.PointLight(color, power, reach, 1.6); p.position.set(...at); return p; }
