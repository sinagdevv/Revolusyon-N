/** Quality presets and the Auto governor. Pure: no DOM, no three.js, so the UI and the tests can import it. */
export type Preset = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export interface Tier { scale: number; shadows: boolean; particles: number; crowd: number; post: boolean }

const TIERS: Record<Exclude<Preset, 'auto'>, Tier> = {
  low: { scale: .6, shadows: false, particles: .35, crowd: .25, post: false },
  medium: { scale: .8, shadows: true, particles: .65, crowd: .6, post: true },
  high: { scale: 1, shadows: true, particles: 1, crowd: 1, post: true },
  ultra: { scale: 1, shadows: true, particles: 1, crowd: 1, post: true },
};
/** best to worst: the order Auto walks down */
export const LADDER = ['ultra', 'high', 'medium', 'low'] as const;
/** `auto` starts from `high`; the governor then lowers it only if this machine proves it needs that */
export function resolvePreset(preset: Preset | undefined): Tier { return { ...TIERS[!preset || preset === 'auto' ? 'high' : preset] }; }

/**
 * Walks one rung down the ladder after sustained slowness. It never climbs back by itself (climbing is what
 * makes a governor oscillate): the player can raise the preset in the menu, which calls `reset`.
 * - a window counts only when most of its frames are slow, so one hitch (first-use costs, a tab switch) is ignored
 * - frames over `ignore` ms are not counted at all: that is the page being hidden or a load, not the GPU
 * - after a drop, `cooldown` seconds must pass before the next one is considered
 */
export class AutoQuality {
  rung: number; private slow = 0; private total = 0; private time = 0; private cool = 0;
  constructor(start: Exclude<Preset, 'auto'> = 'high', private target = 1000 / 40, private window = 3, private cooldown = 8, private ignore = 250) { this.rung = LADDER.indexOf(start); }
  get tier(): Exclude<Preset, 'auto'> { return LADDER[this.rung]; }
  reset(start: Exclude<Preset, 'auto'> = 'high') { this.rung = LADDER.indexOf(start); this.slow = this.total = this.time = 0; this.cool = this.cooldown; }
  /** feed every frame's duration in ms; returns the new tier name when it just dropped, else null */
  frame(ms: number): Exclude<Preset, 'auto'> | null {
    if (ms > this.ignore) return null;
    const s = ms / 1000; if (this.cool > 0) { this.cool -= s; return null; }
    this.time += s; this.total++; if (ms > this.target) this.slow++;
    if (this.time < this.window) return null;
    const bad = this.slow / this.total > .6; this.slow = this.total = this.time = 0;
    if (!bad || this.rung >= LADDER.length - 1) return null;
    this.rung++; this.cool = this.cooldown; return this.tier;
  }
}
