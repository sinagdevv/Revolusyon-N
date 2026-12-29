// TEMPORARY: Agent 1's src/engine/perf/quality.ts `resolvePreset` replaces `resolvePreset` below.
import type { Preset, Quality, Settings } from '@/state/settings';

export interface Resolved { scale: number; shadows: boolean; particles: number; crowd: number; post: boolean; quality: Quality }
export const PRESETS: Exclude<Preset, 'auto'>[] = ['low', 'medium', 'high', 'ultra'];
const TABLE: Record<Exclude<Preset, 'auto'>, Resolved> = {
  low: { scale: .6, shadows: false, particles: .35, crowd: .25, post: false, quality: 'low' },
  medium: { scale: .8, shadows: true, particles: .65, crowd: .6, post: true, quality: 'medium' },
  high: { scale: 1, shadows: true, particles: 1, crowd: 1, post: true, quality: 'high' },
  ultra: { scale: 1, shadows: true, particles: 1, crowd: 1, post: true, quality: 'high' },
};
/** Auto starts from High; the engine's governor lowers the effective tier when the machine cannot keep up */
export const resolvePreset = (p: Preset): Resolved => TABLE[p === 'auto' ? 'high' : p];
/** the settings a preset writes */
export const presetPatch = (p: Preset): Partial<Settings> => ({ preset: p, ...resolvePreset(p) });
