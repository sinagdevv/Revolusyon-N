import type * as THREE from 'three';
import type { WetGround } from '../../ground';
import type { Air } from '@/audio/legacy';
import type { Quality, Settings } from '@/state/settings';
import type { ArenaId } from '@/state/match';

export type V3 = readonly [number, number, number];
/** How hard the last blow was: 1 minor, 2 heavy, 3 finishing. 0 = calm. */
export type HitLevel = 0 | 1 | 2 | 3;

/**
 * One camera keyframe of a stage's moving preview. `t` is seconds from the start of the loop.
 * The first key is t = 0 and the LAST key must repeat the first (same eye, aim, fov), so the loop is seamless.
 * Keep the loop 8 to 12 s. Between keys the camera follows a smooth (C1) curve, so only a few keys are needed.
 */
export interface PreviewKey { t: number; eye: V3; aim: V3; fov: number }

/** What a stage module may touch while building and running. Everything it creates must go through here so it is freed with the stage. */
export interface StageHost {
  readonly id: ArenaId; readonly scene: THREE.Scene;
  /** push every geometry, material, texture, instanced mesh you create; they are disposed with the stage */
  readonly own: { dispose(): void }[];
  /** live settings (read per frame, never cache): quality, reducedMotion, particles, ... */
  readonly settings: Settings;
  readonly quality: Quality; readonly reducedMotion: boolean;
  /** how hard the last big hit still shakes the place, decaying to 0. Light 0.4, heavy 1, finishing 2 */
  readonly hit: number;
  /** same thing as a level: 0 calm, 1 minor, 2 heavy, 3 finishing */
  readonly level: HitLevel;
  /** groups that hop a little when the place is hit. Push before the first hit */
  readonly jump: THREE.Object3D[];
  /** [light, base intensity] of every PointLight in the scene; they dip and stutter on a hit. Found on the first hit, so add lights during build */
  readonly lights: [THREE.PointLight, number][];
  /** run `fn` every frame. `t` is engine seconds, `still` = reduced motion */
  tick(fn: (t: number, still: boolean) => void): void;
  /** background colour, exponential fog, optional sky dome (its geometry, material and map are disposed for you) */
  base(bg: string, fog: string, density: number, sky?: THREE.Mesh): void;
  /** the wet reflective floor (centred on x = 0, depth d, centre z). Call once */
  ground(map: THREE.Texture, w: number, d: number, z: number, wet: number, o?: THREE.MeshStandardMaterialParameters): WetGround;
  /** the camera used for the fight and arena-select framing: eye, aim, vertical fov (16:9) */
  view(eye: V3, aim: V3, fov: number): void;
  /** `n` particles/instances scaled by the quality tier (low 40%, medium 70%, high 100%) */
  scale(n: number): number;
}

/** A place to fight. Visual and audio only: it never touches combat rules, arena size or fighter positions (the fight runs along x at z = 0). */
export interface StageDef {
  id: ArenaId;
  /** UI text; keep identical to ARENAS in src/state/match.ts (a test checks) */
  name: string; location: string; time: string; weather?: string;
  /** GLB models loaded before build and passed to it in order; [] for a stage built from code */
  models: string[];
  build(host: StageHost, models: THREE.Group[]): void;
  /** moving preview loop, see PreviewKey */
  preview: PreviewKey[];
  /** a still camera INSIDE the scene used to render public/stages/<id>.webp; defaults to the middle of the preview */
  thumb?: Omit<PreviewKey, 't'>;
  /** the ambience bed (`amb.<kind>` recording when it exists, a synthesised bed otherwise) */
  ambience: Air;
  /** free-form music hint for the music director; not used yet */
  music?: string;
  /** called once per registered blow with its level, for stage-specific extras (sparks, lights) */
  reactions?(host: StageHost, level: 1 | 2 | 3): void;
  /** `/stages/<id>.webp` (a `.jpg` of the same name is the fallback) */
  thumbnail: string;
  /** called at build and again whenever the quality setting changes; adjust what the tier can afford */
  quality?: Partial<Record<Quality, (host: StageHost) => void>>;
}
