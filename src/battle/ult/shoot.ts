import * as THREE from 'three';
import { audio, music } from '@/audio';
import type { Engine } from '@/engine/engine';
import { fontsReady } from '@/engine/sheets';
import { shakeGain } from '../show/fx';
import { SIZE } from '../show/fighter';
import { FighterModel } from '../show/model';
import type { Film } from './film';

export const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
/** 0 to 1 while t goes from a to b */
export const at = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const out = (p: number, n = 3) => 1 - Math.pow(1 - p, n), soft = (p: number) => p * p * (3 - 2 * p);
/** strength, colour, where it is, and for the big ones where it points */
type Beam = [i: number, color: string, x: number, y: number, z: number, tx?: number, ty?: number, tz?: number];
type Lamp = [i: number, color: string, x: number, y: number, z: number, reach?: number];
export interface Lights { hemi?: [i: number, sky: string, ground: string]; key?: Beam; rim?: Beam; lamp?: Lamp; front?: Lamp }

/** What every film needs: the fighter as an actor, a camera with weight, a few lamps, and moments that happen once. A film only says what each second looks like, in `take`. */
export abstract class Shoot implements Film {
  abstract readonly length: number; readonly scene = new THREE.Scene();
  protected hemi = new THREE.HemisphereLight('#4d7488', '#2a1420', .5); protected key = new THREE.DirectionalLight('#ffd9a0', 0); protected rim = new THREE.DirectionalLight('#39c6d8', 0); protected lamp = new THREE.PointLight('#ffb84a', 0, 6, 1.6); protected front = new THREE.PointLight('#ff9a3a', 0, 26, 1.2);
  /** between the eyes, near enough; true after `pose` */ protected eyes = new V(); protected shake = 0; protected t = 0; /** a phone held upright */ protected tall = false; /** 0 when screen effects are off */ protected fx = 1; private done = new Set<string>(); private bent: [THREE.Bone, THREE.Quaternion][] = []; private gone: [THREE.Bone, THREE.Vector3][] = []; private to = new V(); private q = new THREE.Quaternion(); private eu = new THREE.Euler(); private p = new V();
  /** the name of the move, in the picture */ protected name?: THREE.Mesh;
  protected own: { dispose(): void }[] = [];

  /** props that belong to a clip but not to the film */ protected hide: RegExp | null = null;
  protected static async cast(id: string) { await Promise.all([fontsReady(), music.preloadStingers([`confirm.${id}`]), music.preloadScore(id)]); return FighterModel.load(id); }
  protected constructor(protected e: Engine, protected man: FighterModel, sky: string, haze: string, thick: number) {
    const s = this.scene; man.root.scale.setScalar(SIZE); s.background = new THREE.Color(sky); s.fog = new THREE.FogExp2(haze, thick); s.add(man.root);
    this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3, near: .5, far: 30 }); this.key.shadow.normalBias = .03; s.add(this.hemi, this.key, this.key.target, this.rim, this.rim.target, this.lamp, this.front);
  }
  /** call at the end of the constructor: nothing in a film may pop out at the edge of the picture */
  protected ready() { if (this.name) this.scene.add(this.name); this.scene.traverse(o => { o.frustumCulled = false; }); }

  begin(twin: boolean) { this.done.clear(); this.shake = 0; this.t = 0; this.man.tint(twin); this.man.white.value = 0; this.man.shade.value = 1; this.e.cam.clearViewOffset(); this.e.cam.up.set(0, 1, 0); this.play(0, 0); }
  play(t: number, dt: number) {
    const u = this.e.post.u; this.t = t; this.tall = this.e.cam.aspect < 1; this.fx = this.e.settings.screenFx ? 1 : 0; this.shake *= Math.exp(-dt * 8); u.zoom.value *= Math.exp(-dt * 9); u.lines.value *= Math.exp(-dt * 7);
    u.radial.value = 1; u.foc.value.set(.5, .5); u.inkFar.value = 46; u.imp.value = u.impRed.value = u.flash.value = 0; u.bloom.value = 1; if (this.name) this.name.visible = false; this.take(t, dt);
  }
  /** what the picture is at second t */ protected abstract take(t: number, dt: number): void;

  /** something that happens once, unless the film jumped past it */
  protected once(k: string, when: number, fn: () => void) { if (this.t >= when && !this.done.has(k)) { this.done.add(k); if (this.t - when < .25) fn(); } }
  protected beats(k: string, when: number[], fn: (i: number) => void) { when.forEach((w, i) => this.once(k + i, w, () => fn(i))); }
  /** a little under their level in a fight, to leave room for the score and the voice */
  protected sfx(id: string, gain = 1, rate = 1) { audio.play(id, { gain: gain * .6, rate, power: gain * .6 }); }
  /** a blow to the camera */
  protected jolt(shake: number, zoom = 0, lines = 0) { const u = this.e.post.u; this.shake = Math.max(this.shake, shake); u.zoom.value = Math.max(u.zoom.value, zoom * this.fx); u.lines.value = Math.max(u.lines.value, lines * this.fx); }
  /** the two-colour picture of a hit, for a few frames */
  protected impact(when: number, flash = .5) { const u = this.e.post.u, t = this.t; u.imp.value = this.fx && t >= when && t < when + .075 ? 1 : 0; u.impRed.value = t >= when + .04 ? 1 : 0; if (t >= when + .075) u.flash.value = Math.max(u.flash.value, flash * Math.exp(-(t - when - .075) * 9)); }

  /** the body at one moment of one clip */
  protected pose(clip: string, sec: number, x: number, y: number, z: number, turn: number, nod = 0, side = 0) {
    const m = this.man, len = m.clips.get(clip)?.duration ?? 1; m.root.visible = true; this.bent.forEach(([b, q]) => b.quaternion.copy(q)); this.gone.forEach(([b, s]) => b.scale.copy(s)); this.bent = []; this.gone = [];   // a clip only writes what changed, so last frame's nod has to be taken back first
    m.play(clip, { fade: 0, at: clamp(sec, 0, len - .001) }); m.halt(); m.update(0); if (this.hide) for (const [n, b] of m.bones) if (this.hide.test(n)) { this.gone.push([b, b.scale.clone()]); b.scale.setScalar(.0001); }
    const head = m.bones.get('Head'), neck = m.bones.get('Neck'); for (const b of [head, neck]) if (b) { this.bent.push([b, b.quaternion.clone()]); b.quaternion.multiply(this.q.setFromEuler(this.eu.set(nod / 2, side / 2, 0))); }
    m.root.position.set(x, y, z); m.root.rotation.set(0, turn, 0); m.root.updateMatrixWorld(true); if (head) this.eyes.setFromMatrixPosition(head.matrixWorld).y += .1; return this.eyes;
  }
  /** the fighter isn't in this shot */
  protected away() { this.man.root.visible = false; }
  protected shot(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number, roll = 0, low = .12) {
    const c = this.e.cam, k = this.shake * shakeGain(this.e.settings), t = this.t; c.position.set(x + Math.sin(t * 71) * k, Math.max(low, y + Math.sin(t * 83) * k), z); c.lookAt(this.to.set(tx + Math.sin(t * 47) * k * .6, ty + Math.sin(t * 61) * k * .6, tz)); c.rotateZ(roll + Math.sin(t * 57) * k * .25); c.fov = this.tall ? Math.min(100, fov * 1.6) : fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** every lamp for this moment; what isn't named is off */
  protected light({ hemi = [.3, '#4d7488', '#2a1420'], key, rim, lamp, front }: Lights) {
    this.hemi.intensity = hemi[0]; this.hemi.color.set(hemi[1]); this.hemi.groundColor.set(hemi[2]);
    for (const [l, b] of [[this.key, key], [this.rim, rim]] as const) { l.intensity = b?.[0] ?? 0; if (b) { l.color.set(b[1]); l.position.set(b[2], b[3], b[4]); l.target.position.set(b[5] ?? 0, b[6] ?? 1, b[7] ?? 0); } }
    for (const [l, b] of [[this.lamp, lamp], [this.front, front]] as const) { l.intensity = b?.[0] ?? 0; if (b) { l.color.set(b[1]); l.position.set(b[2], b[3], b[4]); l.distance = b[5] ?? 6; } }
  }
  /** throws the name of the move at the screen at second `when`: bottom corner, or the middle on a phone. side: 1 right, -1 left */
  protected call(when: number, side: 1 | -1 = 1, size = .82, y = -.72, tilt = .045) {
    const m = this.name, k = this.t - when; if (!m || k < 0) return; const c = this.e.cam, far = 2.2, half = Math.tan(c.fov / 114.6) * far * c.aspect, high = Math.tan(c.fov / 114.6) * far, n = at(k, 0, .16), big = Math.min(size * high / 1.22, half * (this.tall ? 1.8 : 1.2) / 3.1); m.visible = true;
    m.position.copy(c.position).add(this.p.set(this.tall ? 0 : side * (half * .93 - big * 1.55), this.tall ? -high * .56 : y * high / 1.22, -far).applyQuaternion(c.quaternion)); m.quaternion.copy(c.quaternion).multiply(this.q.setFromEuler(this.eu.set(0, 0, tilt))); m.scale.setScalar(big * (mix(2.6, 1, out(n, 4)) + Math.max(0, k - .16) * .02));
  }
  dispose() {
    const seen = new Set<{ dispose(): void }>(this.own); this.man.root.removeFromParent();
    this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !o.userData.shared) { seen.add(m.geometry); for (const q of [m.material].flat() as THREE.MeshStandardMaterial[]) { seen.add(q); for (const v of Object.values(q)) if ((v as THREE.Texture | null)?.isTexture) seen.add(v as THREE.Texture); } if ((m as THREE.InstancedMesh).isInstancedMesh) seen.add(m as THREE.InstancedMesh); } }); this.key.shadow.map?.dispose(); seen.forEach(o => o.dispose()); this.man.dispose();
  }
}
