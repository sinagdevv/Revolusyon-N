import type { ArenaId } from '@/state/match';
import type { StageDef } from './types';

/** Every stage module, loaded on demand (static import paths so the bundler can see them). A module's default export is its StageDef. */
const LOAD: Record<ArenaId, () => Promise<{ default: StageDef }>> = {
  malacanan: () => import('./malacanan'), datacenter: () => import('./datacenter'), kanto: () => import('./kanto'),
  'manila-bay': () => import('./manila-bay'), monumento: () => import('./monumento'), 'cubao-expo': () => import('./cubao-expo'),
};
export const stageDef = async (id: ArenaId) => (await LOAD[id]()).default;
export const STAGE_IDS = Object.keys(LOAD) as ArenaId[];
export type { StageDef, StageHost, PreviewKey, HitLevel } from './types';
