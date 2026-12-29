import { resolvePreset as tier } from '@/engine/perf/quality';
import type { Preset, Quality, Settings } from '@/state/settings';

export interface Resolved { scale: number; shadows: boolean; particles: number; crowd: number; post: boolean; quality: Quality }
export const PRESETS: Exclude<Preset, 'auto'>[] = ['low', 'medium', 'high', 'ultra'];
const QUALITY: Record<Exclude<Preset, 'auto'>, Quality> = { low: 'low', medium: 'medium', high: 'high', ultra: 'high' };
export const resolvePreset = (p: Preset): Resolved => ({ ...tier(p), quality: QUALITY[p === 'auto' ? 'high' : p] });
/** the settings a preset writes */
export const presetPatch = (p: Preset): Partial<Settings> => ({ preset: p, ...resolvePreset(p) });
