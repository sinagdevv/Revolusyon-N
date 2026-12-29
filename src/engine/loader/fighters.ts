import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { loadModel, forgetModel } from '../assets';
import { stageDef } from '../scenes/stages';
import type { ArenaId } from '@/state/match';

/** Every fighter the game ships. */
export const FIGHTER_IDS = ['marites', 'hoardencia', 'suga-roll', 'lola-volta', 'boy-bakal', 'promptita', 'mayor-bulsa', 'tomas-tagay'] as const;
export type FighterId = typeof FIGHTER_IDS[number];
/** 'select' = light variant (512 px textures, about half the triangles, only the idle/hover/pick/gesture/win clips; character select only).
 *  'combat' = the full fighter (1024 px variant on the Low preset, chosen inside loadModel). Its clips include every move. */
export type Tier = 'select' | 'combat';

const url = (id: string, tier: Tier) => tier === 'select' ? `/models/fighters-select/${id}.glb` : `/models/fighters/${id}.glb`;

// bytes per url, for the loading bar. Only the caller that starts a download reports bytes; a cached/joined load counts as complete.
const part = new Map<string, [number, number]>(), subs = new Set<(p: Progress) => void>();
export interface Progress { loaded: number; total: number; ratio: number; active: number }
let pending = 0;
const snap = (): Progress => { let loaded = 0, total = 0; for (const [l, t] of part.values()) { loaded += l; total += t; } return { loaded, total, ratio: total ? Math.min(1, loaded / total) : 1, active: pending }; };
const emit = () => { const p = snap(); subs.forEach(f => f(p)); };
/** Subscribe to loading progress of everything requested through this module (fighters and arenas). Returns the unsubscribe function. The callback also gets the current value once. */
export const progress = (fn: (p: Progress) => void) => { subs.add(fn); fn(snap()); return () => { subs.delete(fn); }; };
/** Forget the byte counters (call when the loading bar starts a new job). */
export const resetProgress = () => { if (!pending) { part.clear(); emit(); } };

const track = <T>(key: string, start: (on: (l: number, t: number) => void) => Promise<T>) => {
  part.set(key, [0, 1]); pending++; emit();
  return start((l, t) => { part.set(key, [l, t]); emit(); }).then(
    v => { const [, t] = part.get(key)!; part.set(key, [t, t]); return v; },
    e => { part.delete(key); throw e; }).finally(() => { pending--; emit(); });
};

const flight = new Map<string, Promise<GLTF>>();   // in-flight dedupe (loadModel dedupes too; this also dedupes the progress tracking)
/** Loads one fighter's GLB. Cached for the session and deduped: many callers, one download. A failed download is forgotten so a retry works. */
export function loadFighter(id: string, tier: Tier): Promise<GLTF> {
  const u = url(id, tier); let p = flight.get(u);
  if (!p) { p = track(u, on => loadModel(u, on)); flight.set(u, p); p.catch(() => flight.delete(u)); }
  return p;
}
/** Frees a fighter's GPU memory and cache entries (both tiers unless one is named). Only when no FighterModel made from it is still in a scene. */
export function releaseFighter(id: string, tier?: Tier) {
  for (const t of tier ? [tier] : (['select', 'combat'] as Tier[])) { const u = url(id, t); flight.delete(u); part.delete(u); void forgetModel(u); }
  emit();
}
/** Starts downloading an arena's models (and its code module) so the fight loads from cache. Safe to call many times; resolves when ready, never rejects. */
export async function preloadArena(id: ArenaId): Promise<void> {
  try { const def = await stageDef(id); await Promise.all(def.models.map(m => track(m, on => loadModel(m, on)))); } catch { /* the real load will report the error */ }
}
