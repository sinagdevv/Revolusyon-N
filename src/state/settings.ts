import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Quality = 'low' | 'medium' | 'high';
export interface Settings {
  particles: number;      // 0..1
  master: number; music: number; effects: number;
  quality: Quality;
  scale: number;          // render resolution, .5..1
  shadows: boolean;
  screenFx: boolean;      // zoom blur, speed lines, impact frames
  reducedMotion: boolean;
  // the fight's own switches, on the skill deck
  ghosts: boolean; afterimages: boolean; freeze: boolean; slow: boolean;
}
export const DEFAULTS: Settings = {
  particles: 1, master: .8, music: .6, effects: .9, quality: 'high', scale: 1, shadows: true, screenFx: true, reducedMotion: false,
  ghosts: true, afterimages: true, freeze: false, slow: false,
};
interface Store extends Settings { set: (p: Partial<Settings>) => void; reset: () => void }

export const useSettings = create<Store>()(persist(
  set => ({ ...DEFAULTS, set: p => set(p), reset: () => set({ ...DEFAULTS }) }),
  {
    name: 'revolusyon-settings', version: 1, skipHydration: true,
    // a first visit follows the system's motion preference; after that the player's own choice wins
    onRehydrateStorage: () => (s, err) => {
      if (err || typeof window === 'undefined' || localStorage.getItem('revolusyon-settings')) return;
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) s?.set({ reducedMotion: true });
    },
  },
));
