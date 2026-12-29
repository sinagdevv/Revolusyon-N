import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Quality = 'low' | 'medium' | 'high';
export type Preset = 'auto' | 'low' | 'medium' | 'high' | 'ultra'; export type FpsCap = 30 | 60 | 0;
export interface Settings {
  particles: number;      // 0..1
  /** volumes, 0..1. `master` scales the five buses; `muted` silences everything without losing the levels */
  master: number; music: number; combat: number; ui: number; ambience: number; voice: number; muted: boolean;
  /** the announcer's own level (it also follows `voice`) */ announcer: number;
  /** dialogue subtitles: on/off, size, the English gloss under the Filipino, every vocal effort too, and the box's opacity */
  subtitles: boolean; subtitleSize: 'm' | 'l' | 'xl'; subtitleEn: boolean; subtitleEfforts: boolean; subtitleBg: number;
  quality: Quality;
  /** the graphics preset the player picked; 'auto' lets the governor choose. fpsCap 0 = uncapped. crowd: ambient crowd density 0..1. post: post-processing */
  preset: Preset; fpsCap: FpsCap; crowd: number; post: boolean;
  scale: number;          // render resolution, .5..1
  shadows: boolean;
  screenFx: boolean;      // zoom blur, speed lines, impact frames
  reducedMotion: boolean;
  /** independent of reducedMotion: no full-screen impact frames or flashes / how much the camera shakes, 0..1 */
  reducedFlash: boolean; shake: number;
  /** how skills are picked while planning: the radial wheel, or the compact list. Both drive the same choices. `radialPlace` is where the wheel sits. */
  skillLayout: 'radial' | 'list'; radialPlace: 'auto' | 'left' | 'center' | 'right'; /** the wheel's centre card explains each skill in a sentence */ skillHints: boolean;
  // the fight's own switches, on the skill deck
  ghosts: boolean; afterimages: boolean; freeze: boolean; slow: boolean;
}
export const DEFAULTS: Settings = {
  particles: 1, master: .8, music: .7, combat: .9, ui: .6, ambience: .8, voice: .9, muted: false, announcer: .8, subtitles: true, subtitleSize: 'l', subtitleEn: true, subtitleEfforts: false, subtitleBg: .6, skillLayout: 'radial', radialPlace: 'auto', skillHints: true, quality: 'high', preset: 'auto', fpsCap: 60, crowd: 1, post: true, scale: 1, shadows: true, screenFx: true, reducedMotion: false, reducedFlash: false, shake: 1,
  ghosts: true, afterimages: true, freeze: false, slow: false,
};
interface Store extends Settings { set: (p: Partial<Settings>) => void; reset: () => void }

/** version 1 had `effects` (all sound effects) and `music` (which actually drove the ambience) */
export function migrate(old: unknown, version: number): Partial<Settings> {
  const s = { ...(old as Record<string, unknown>) };
  if (version < 2) { if (typeof s.effects === 'number') { s.combat = s.effects; s.ui = Math.min(.6, s.effects as number); } if (typeof s.music === 'number') { s.ambience = s.music; delete s.music; } delete s.effects; }
  if (version < 3) { // presets, fps cap, crowd, post arrive with defaults; just repair bad stored values
    if (!['auto', 'low', 'medium', 'high', 'ultra'].includes(s.preset as string)) delete s.preset;
    if (![30, 60, 0].includes(s.fpsCap as number)) delete s.fpsCap;
    if (typeof s.crowd !== 'number' || !(s.crowd >= 0 && s.crowd <= 1)) delete s.crowd;
    if (typeof s.post !== 'boolean') delete s.post;
  }
  return s as Partial<Settings>;
}

export const useSettings = create<Store>()(persist(
  set => ({ ...DEFAULTS, set: p => set(p), reset: () => set({ ...DEFAULTS }) }),
  {
    name: 'revolusyon-settings', version: 3, skipHydration: true, migrate,
    // a first visit follows the system's motion preference; after that the player's own choice wins
    onRehydrateStorage: () => (s, err) => {
      if (err || typeof window === 'undefined' || localStorage.getItem('revolusyon-settings')) return;
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) s?.set({ reducedMotion: true, reducedFlash: true });
    },
  },
));
