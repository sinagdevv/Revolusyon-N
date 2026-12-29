import * as THREE from 'three';
import { tex } from '../../paint';
import { keyLight, lamp } from '../set';
import type { PreviewKey, StageDef } from './types';

const KEYS: PreviewKey[] = [
  { t: 0, eye: [-3, 1.8, 9], aim: [0, 2, -6], fov: 50 }, { t: 4, eye: [0, 2.2, 8], aim: [0, 2, -6], fov: 50 }, { t: 8, eye: [3, 1.8, 9], aim: [0, 2, -6], fov: 50 }, { t: 10, eye: [0, 1.6, 9.6], aim: [0, 2, -6], fov: 50 }, { t: 12, eye: [-3, 1.8, 9], aim: [0, 2, -6], fov: 50 },
];
/** A neutral dark set (flat floor, fog, two lights) standing in for a stage until its real module replaces the file. */
export function placeholder(d: Pick<StageDef, 'id' | 'name' | 'location' | 'time' | 'weather' | 'ambience'>): StageDef {
  return {
    ...d, models: [], thumbnail: `/stages/${d.id}.webp`, preview: KEYS, thumb: { eye: [-1, 1.9, 9], aim: [0, 2, -6], fov: 52 },
    build(h) {
      h.base('#0b1118', '#121c26', .02); h.ground(tex(64, 64, (g, w) => { g.fillStyle = '#2a323a'; g.fillRect(0, 0, w, w); }), 60, 44, -2, .5);
      h.scene.add(new THREE.HemisphereLight('#6f86a0', '#2a2220', .7), keyLight('#a8bcd4', 1.2, [10, 20, 12], 24), lamp('#ffb070', 30, 14, [-6, 3, -3]));
      h.view([0, 1.9, 9.6], [0, 2.4, -8], 50);
    },
  };
}
