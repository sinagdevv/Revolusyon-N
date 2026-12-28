import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from '@/engine/assets';
import { paint } from '@/engine/paint';

const INK = new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .009, .014), fog: true });

/** Lets the clothes turn blue at the flip of a uniform: their light and dark stay, their own colours go. Multiplying a tint in would barely show on dark cloth. */
function recolour(m: THREE.MeshStandardMaterial, twin: { value: number }) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey(), blue = (v: string) => `{ float l = dot(${v}, vec3(.3, .59, .11)); ${v} = mix(${v}, mix(vec3(.012, .06, .3), vec3(.42, .8, 1.), smoothstep(0., .85, l)), uTwin * .92); }`;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.uTwin = twin; s.fragmentShader = 'uniform float uTwin;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${blue('diffuseColor.rgb')}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${blue('totalEmissiveRadiance')}`); };
  m.customProgramCacheKey = () => key + 'twin';
}

/** A fighter's body: the shared GLB cloned with its own bones, painted materials and animation clips. Faces +Z, feet at 0. */
export class FighterModel {
  readonly root: THREE.Group; readonly mixer: THREE.AnimationMixer; readonly clips = new Map<string, THREE.AnimationClip>();
  readonly bones = new Map<string, THREE.Bone>(); readonly meshes: THREE.SkinnedMesh[] = []; readonly mats: THREE.MeshStandardMaterial[] = [];
  private twin = { value: 0 }; private now: THREE.AnimationAction | null = null; private bind = new Map<THREE.Bone, [THREE.Quaternion, THREE.Vector3]>();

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
          const glass = kind === 'Glass', lit = kind === 'Screen' || kind === 'Glow';
          const p = paint({ map: src.map, color: lit ? '#fff' : new THREE.Color(.8, .8, .8), emissive: '#fff', emissiveMap: src.map, emissiveIntensity: lit ? 1.4 : .3, roughness: .88, transparent: glass || kind === 'Glow', alphaTest: kind === 'Glow' ? .3 : 0, depthWrite: !glass, side: glass ? THREE.DoubleSide : THREE.FrontSide }, { strength: .22, steps: .45 });
          if (/Cloth|Shirt|Barong|Slacks|Leggings|Bike|Mech/.test(kind)) recolour(p, this.twin);
          p.name = kind; this.mats.push(p); mat = p;
        }
        made.set(kind, mat);
      }
      m.material = mat; m.castShadow = kind !== 'Ink' && kind !== 'Glass'; m.receiveShadow = m.castShadow; this.meshes.push(m);
    });
    this.bones.forEach(b => this.bind.set(b, [b.quaternion.clone(), b.position.clone()]));
    this.mixer = new THREE.AnimationMixer(this.root); for (const c of gltf.animations) this.clips.set(c.name, c);
  }
  /** Cross-fades to a clip. Returns its length in seconds, 0 if the fighter has no such clip. */
  play(name: string, { fade = .15, loop = false, rate = 1, at = 0 } = {}) {
    const c = this.clips.get(name); if (!c) return 0;
    const a = this.mixer.clipAction(c); if (a !== this.now) { this.now?.fadeOut(fade); if (fade) a.reset().fadeIn(fade); else { this.mixer.stopAllAction(); a.reset(); } } else a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = rate; a.time = at; a.play(); this.now = a; return c.duration;
  }
  /** back to the pose the model was built in */
  restPose() { this.bind.forEach(([q, p], b) => { b.quaternion.copy(q); b.position.copy(p); }); }
  /** The rig has extra joints that ride halfway between a limb's two bones and keep its volume. Clips carry them baked; a pose made in code needs them worked out. */
  fixHelpers() {
    const d = new THREE.Quaternion(), id = new THREE.Quaternion();
    for (const [n, b] of this.bones) { const k = /^(.*)(Half|Swing)$/.exec(n), src = k && this.bones.get(k[1]); if (!src) continue; const a = this.bind.get(src)![0], r = this.bind.get(b)![0]; d.copy(a).invert().multiply(src.quaternion); if (this.bones.has(k[1] + 'Swing')) { const tw = new THREE.Quaternion(0, d.y, 0, d.w).normalize(); d.multiply(tw.invert()); } if (k[2] === 'Half') d.slerp(id, .5); b.quaternion.copy(r).multiply(d); }
  }
  /** the second player's colours, for when both pick the same fighter. Skin stays */
  tint(on: boolean) { this.twin.value = on ? 1 : 0; }
  /** 0 as lit by the scene, 1 picked out */
  light(k: number) { for (const m of this.mats) if (!/Screen|Glow/.test(m.name)) m.emissiveIntensity = .1 + .24 * k; }
  update(dt: number) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.mats.forEach(m => m.dispose()); this.root.removeFromParent(); }
}
