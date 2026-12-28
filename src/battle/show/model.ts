import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from '@/engine/assets';
import { paint } from '@/engine/paint';

const INK = new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .009, .014), fog: true });

/** A fighter's body: the shared GLB cloned with its own bones, painted materials and animation clips. Faces +Z, feet at 0. */
export class FighterModel {
  readonly root: THREE.Group; readonly mixer: THREE.AnimationMixer; readonly clips = new Map<string, THREE.AnimationClip>();
  readonly bones = new Map<string, THREE.Bone>(); readonly meshes: THREE.SkinnedMesh[] = []; readonly mats: THREE.MeshStandardMaterial[] = [];
  private now: THREE.AnimationAction | null = null;

  static async load(id: string) { return new FighterModel(id, await loadModel(`/models/fighters/${id}.glb`)); }
  private constructor(readonly id: string, gltf: Awaited<ReturnType<typeof loadModel>>) {
    this.root = SkeletonUtils.clone(gltf.scene) as THREE.Group; const made = new Map<string, THREE.Material>();
    this.root.traverse(o => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name.replace(/^mixamorig:?/, ''), o as THREE.Bone);
      const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial, kind = src.name; o.userData.shared = true; m.frustumCulled = false;
      let mat = made.get(kind);
      if (!mat) {
        if (kind === 'Ink') mat = INK;
        else {
          const glass = kind === 'Glass', lit = kind === 'Screen';
          const p = paint({ map: src.map, color: lit ? '#fff' : new THREE.Color(.8, .8, .8), emissive: '#fff', emissiveMap: src.map, emissiveIntensity: lit ? 1.4 : .3, roughness: .88, transparent: glass, depthWrite: !glass, side: glass ? THREE.DoubleSide : THREE.FrontSide }, { strength: .22, steps: .45 });
          p.name = kind; this.mats.push(p); mat = p;
        }
        made.set(kind, mat);
      }
      m.material = mat; m.castShadow = kind !== 'Ink' && kind !== 'Glass'; m.receiveShadow = m.castShadow; this.meshes.push(m);
    });
    this.mixer = new THREE.AnimationMixer(this.root); for (const c of gltf.animations) this.clips.set(c.name, c);
  }
  /** Cross-fades to a clip. Returns its length in seconds, 0 if the fighter has no such clip. */
  play(name: string, { fade = .15, loop = false, rate = 1, at = 0 } = {}) {
    const c = this.clips.get(name); if (!c) return 0;
    const a = this.mixer.clipAction(c); if (a !== this.now) { this.now?.fadeOut(fade); if (fade) a.reset().fadeIn(fade); else { this.mixer.stopAllAction(); a.reset(); } } else a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = rate; a.time = at; a.play(); this.now = a; return c.duration;
  }
  update(dt: number) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.mats.forEach(m => m.dispose()); this.root.removeFromParent(); }
}
