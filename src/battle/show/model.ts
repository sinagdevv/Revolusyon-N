import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from '@/engine/assets';
import { paint } from '@/engine/paint';
import { LOOKS } from '@/engine/look';

const INK = new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .009, .014), fog: true });

type Num = { value: number };
/** the arena's character light, shared by every fighter: an additive rim in the arena's rim colour, strongest on edges facing up and away from the camera. Authored maps stay untouched underneath. */
const RIM = { value: new THREE.Color(0, 0, 0) }, RIM_SCALE = .16;
const PARTS = ['none', 'handR', 'handL', 'extra', 'armR', 'armL', 'legs', 'head'] as const;
export type Part = typeof PARTS[number];
/** which part a bone belongs to: what each hand holds, other gear, or a limb */
const partOf = (n: string): Part => /^(Phone|Washboard|Pipe|Chair|Bag|MechArmR|MechForeArmR|MechWheel)/.test(n) ? 'handR' : /^(Fan|MechArmL|MechForeArmL|MechHandL|MechFingers)/.test(n) ? 'handL' : /^(BeltBag|Towel|Whip|Bottle|Lanyard|Basket|BokChoy|Eggplant|Pumpkin|Cabbage|Carrot|Squash)/.test(n) ? 'extra' : /^Right(Arm|Fore|Hand)/.test(n) ? 'armR' : /^Left(Arm|Fore|Hand)/.test(n) ? 'armL' : /(Leg|Foot|Toe)/.test(n) ? 'legs' : /^(Head|Neck)/.test(n) ? 'head' : 'none';
/** marks every vertex with the part it belongs to. The geometry is shared, so this happens once per fighter */
function markParts(m: THREE.SkinnedMesh) {
  const g = m.geometry; if (g.attributes.part) return; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count, out = new Uint8Array(n), of = m.skeleton.bones.map(b => PARTS.indexOf(partOf(b.name.replace(/^mixamorig:?/, ''))));
  for (let i = 0; i < n; i++) { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const v = sw.getComponent(i, k); if (v > w) { w = v; best = si.getComponent(i, k); } } out[i] = of[best] ?? 0; } g.setAttribute('part', new THREE.BufferAttribute(out, 1));
}
/** Adds three things a fight needs to a painted material: clothes that turn blue for the second player (their light and dark stay, their own colours go), a body that flashes white when hit, and a shade that hides it in the dark. */
/** Everything a fight adds to a painted material, by uniform; nothing here changes the authored textures. */
function battleReady(m: THREE.MeshStandardMaterial, twin: Num | null, white: Num, shade: Num, dull: { value: number[] }) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey(), blue = (v: string) => twin ? `{ float l = dot(${v}, vec3(.3, .59, .11)); ${v} = mix(${v}, mix(vec3(.012, .06, .3), vec3(.42, .8, 1.), smoothstep(0., .85, l)), uTwin * .92); }` : '';
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.uTwin = twin ?? { value: 0 }; s.uniforms.uWhite = white; s.uniforms.uShade = shade; s.uniforms.uDull = dull; s.uniforms.uRim = RIM;
    s.vertexShader = `attribute float part;uniform float uDull[${PARTS.length}];varying float vDull;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDull = uDull[int(part + .5)];');
    s.fragmentShader = 'uniform float uTwin, uWhite, uShade;uniform vec3 uRim;varying float vDull;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${blue('diffuseColor.rgb')}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${blue('totalEmissiveRadiance')}`)
      .replace('#include <opaque_fragment>', 'float rimF = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.6) * (.45 + .55 * clamp(normal.y * .5 + .5, 0., 1.));\noutgoingLight += uRim * rimF;\n#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))) * vec3(.2, .24, .3), vDull);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.5, 1.45, 1.35), uWhite) * uShade;');
  };
  m.customProgramCacheKey = () => key + (twin ? 'twin' : 'body');
}

/** A fighter's body: the shared GLB cloned with its own bones, painted materials and animation clips. Faces +Z, feet at 0. */
export class FighterModel {
  readonly uid = THREE.MathUtils.generateUUID(); readonly root: THREE.Group; readonly mixer: THREE.AnimationMixer; readonly clips = new Map<string, THREE.AnimationClip>();
  readonly bones = new Map<string, THREE.Bone>(); readonly meshes: THREE.SkinnedMesh[] = []; readonly mats: THREE.MeshStandardMaterial[] = [];
  private twin = { value: 0 }; /** 0 to 1: flashing white */ readonly white = { value: 0 }; /** 1 normal, 0 unlit */ readonly shade = { value: 1 }; private dulls = { value: PARTS.map(() => 0) }; private ink?: THREE.MeshBasicMaterial; private now: THREE.AnimationAction | null = null; private bind = new Map<THREE.Bone, [THREE.Quaternion, THREE.Vector3]>();

  /** development comparison: the authored glTF materials as plain physically based shading, or the game's painted shading */
  authored(on: boolean) { for (const m of this.meshes) { const s = m.userData.src as THREE.Material | undefined, g = m.userData.game as THREE.Material | undefined; if (s && g && g !== INK) m.material = on ? s : g; } }
  /** sets the character light for an arena (see look.ts); unknown arenas get none */
  static light(arena: string) { const l = LOOKS[arena]; RIM.value.set(l ? l.rim : '#000000').multiplyScalar(l ? l.rimI * RIM_SCALE : 0); }
  static async load(id: string) { return new FighterModel(id, await loadModel(`/models/fighters/${id}.glb`)); }
  private constructor(readonly id: string, gltf: Awaited<ReturnType<typeof loadModel>>) {
    this.root = SkeletonUtils.clone(gltf.scene) as THREE.Group; const made = new Map<string, THREE.Material>();
    this.root.traverse(o => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name.replace(/^mixamorig:?/, ''), o as THREE.Bone);
      const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial, kind = src.name; o.userData.shared = true; m.frustumCulled = false; if (kind !== 'Ink') markParts(m);
      let mat = made.get(kind);
      if (!mat) {
        if (kind === 'Ink') mat = INK;
        else {
          const glass = /Glass$/.test(kind), old = kind === 'OldGlass', lit = kind === 'Screen' || kind === 'Glow';
          const p = paint({ map: old ? null : src.map, color: lit ? '#fff' : old ? new THREE.Color('#d2e6f2') : glass && !src.map ? src.color.clone().multiplyScalar(.9) : new THREE.Color(.8, .8, .8), opacity: old ? .12 : glass && !src.map ? src.opacity : 1, emissive: '#fff', emissiveMap: src.map, emissiveIntensity: lit ? 1.4 : glass ? 0 : .3, roughness: glass ? .15 : src.roughnessMap ? 1 : .88, metalness: src.metalnessMap ? 1 : 0, normalMap: src.normalMap, metalnessMap: src.metalnessMap, roughnessMap: src.roughnessMap, transparent: glass || kind === 'Glow', alphaTest: kind === 'Glow' ? .3 : 0, depthWrite: !glass, side: glass ? THREE.DoubleSide : THREE.FrontSide }, { strength: .12, steps: .18 });   // a light touch: Vince's smooth sculpting and painted skin must read; strong stepping turned cheeks and brows into flat planes
          battleReady(p, /Cloth|Shirt|Barong|Slacks|Leggings|Bike|Mech/.test(kind) ? this.twin : null, this.white, this.shade, this.dulls);
          p.name = kind; this.mats.push(p); mat = p;
        }
        made.set(kind, mat);
      }
      m.userData.src = src; m.userData.game = mat; m.material = mat; m.castShadow = kind !== 'Ink' && !/Glass$/.test(kind); m.receiveShadow = m.castShadow; this.meshes.push(m);
    });
    this.bones.forEach(b => this.bind.set(b, [b.quaternion.clone(), b.position.clone()]));
    this.mixer = new THREE.AnimationMixer(this.root); for (const c of gltf.animations) this.clips.set(c.name, c);
  }
  /** Cross-fades to a clip. Returns its length in seconds, 0 if the fighter has no such clip. */
  play(name: string, { fade = .15, loop = false, rate = 1, at = 0 } = {}) {
    const c = this.clips.get(name); if (!c) return 0;
    const a = this.mixer.clipAction(c); if (a === this.now && fade && loop && a.enabled && a.isRunning() && a.getEffectiveWeight() > 0) { a.timeScale = rate; return c.duration; }   // same looping clip already playing: no restart pop
    if (a !== this.now) { this.now?.fadeOut(fade); if (fade) a.reset().fadeIn(fade); else { this.mixer.stopAllAction(); a.reset(); } } else a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = rate; a.time = at; a.play(); this.now = a; return c.duration;
  }
  /** freezes the clip where it is */
  halt() { if (this.now) this.now.timeScale = 0; }
  /** how fast the clip runs from here on, 1 as it was made */
  pace(rate: number) { if (this.now) this.now.timeScale = rate; }
  /** Cuts something out of the body: every triangle that hangs on the named bones, as a loose mesh centred on 0 whose longest side is `size`. Null if the fighter has nothing like that. */
  piece(on: RegExp, size = 1): THREE.Group | null {
    const out = new THREE.Group(), all = new THREE.Box3(), v = new THREE.Vector3(); let ref = '';
    for (const m of this.meshes) {
      if (m.material === INK || m.material === this.ink) continue; const names = m.skeleton.bones.map(b => b.name.replace(/^mixamorig:?/, '')), g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!ref) ref = names.find(n => on.test(n)) ?? ''; const at = names.indexOf(ref); if (at < 0) return null;
      const own = (i: number) => { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const q = sw.getComponent(i, k); if (q > w) { w = q; best = si.getComponent(i, k); } } return on.test(names[best]); }, ix = g.index, n = ix ? ix.count : si.count, P: number[] = [], N: number[] = [], U: number[] = [], M = m.skeleton.boneInverses[at].clone().multiply(m.bindMatrix), R = new THREE.Matrix3().getNormalMatrix(M);
      for (let t = 0; t < n; t += 3) { const tri = [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k); if (!tri.every(own)) continue; for (const i of tri) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); all.expandByPoint(v); P.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(R).normalize(); N.push(v.x, v.y, v.z); const uv = g.attributes.uv; U.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0); } }
      if (!P.length) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setAttribute('part', new THREE.BufferAttribute(new Uint8Array(P.length / 3), 1)); out.add(new THREE.Mesh(q, m.material));
    }
    if (!out.children.length) return null; const c = all.getCenter(new THREE.Vector3()), k = size / Math.max(...all.getSize(v).toArray()); out.children.forEach(o => { (o as THREE.Mesh).geometry.translate(-c.x, -c.y, -c.z).scale(k, k, k); }); return out;
  }
  /** back to the pose the model was built in */
  restPose() { this.bind.forEach(([q, p], b) => { b.quaternion.copy(q); b.position.copy(p); }); }
  /** The rig has extra joints that ride halfway between a limb's two bones and keep its volume. Clips carry them baked; a pose made in code needs them worked out. `clip` (0 to 1) is how much of the baked clip is in the mix: the baked helpers differ from the worked-out ones by up to 45 degrees, so they are kept in proportion rather than overwritten (no pop when a clip takes over). */
  fixHelpers(clip = 0) {
    const d = new THREE.Quaternion(), t = new THREE.Quaternion(), id = new THREE.Quaternion();
    for (const [n, b] of this.bones) { const k = /^(.*)(Half|Swing)$/.exec(n), src = k && this.bones.get(k[1]); if (!src) continue; const a = this.bind.get(src)![0], r = this.bind.get(b)![0]; d.copy(a).invert().multiply(src.quaternion); if (this.bones.has(k[1] + 'Swing')) { const tw = new THREE.Quaternion(0, d.y, 0, d.w).normalize(); d.multiply(tw.invert()); } if (k[2] === 'Half') d.slerp(id, .5); t.copy(r).multiply(d); if (clip > 0) b.quaternion.slerp(t, 1 - clip); else b.quaternion.copy(t); }
  }
  /** the second player's colours, for when both pick the same fighter. Skin stays */
  tint(on: boolean) { this.twin.value = on ? 1 : 0; }
  /** turns parts of the body grey: the moves they belong to are locked */
  dull(parts: Iterable<Part>) { const on = new Set(parts); PARTS.forEach((p, i) => { this.dulls.value[i] = on.has(p) && p !== 'none' ? .85 : 0; }); }
  /** draws this fighter after everything see-through, so a dark sheet can go between it and the street */
  front(order: number) { for (const m of this.meshes) { m.renderOrder = order; if (m.material === INK) { this.ink ??= Object.assign(INK.clone(), { transparent: true }); m.material = this.ink; } } this.mats.forEach(m => { m.transparent = true; }); }
  /** 0 as lit by the scene, 1 picked out */
  light(k: number) { for (const m of this.mats) if (!/Screen|Glow/.test(m.name)) m.emissiveIntensity = .1 + .24 * k; }
  update(dt: number) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.meshes.forEach(m => m.skeleton.dispose());   /* each clone owns a bone texture */ this.mats.forEach(m => m.dispose()); this.ink?.dispose(); this.root.removeFromParent(); this.now = null; }
}
