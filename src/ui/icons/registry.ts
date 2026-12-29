import type { IconDef } from './types';
import { KITS } from '@/battle/rules/rules';
import { C, P, R, H, T, arrow, hit, star, wedge, swoosh, spark } from './parts';
import { sugaRoll } from './suga-roll';
import { boyBakal } from './boy-bakal';
import { marites } from './marites';
import { lolaVolta } from './lola-volta';
import { promptita } from './promptita';
import { tomasTagay } from './tomas-tagay';
import { hoardencia } from './hoardencia';
import { mayorBulsa } from './mayor-bulsa';

const SETS: Record<string, Record<string, IconDef>> = {
  'suga-roll': sugaRoll, 'boy-bakal': boyBakal, marites, 'lola-volta': lolaVolta, promptita, 'tomas-tagay': tomasTagay, hoardencia, 'mayor-bulsa': mayorBulsa,
};
/** fighter body colour for --c1 (matches cast.ts) */
export const FIGHTER_COLOR: Record<string, string> = {
  'suga-roll': '#ffc23c', 'boy-bakal': '#ff8a3c', marites: '#c79bff', 'lola-volta': '#ff8fb0', promptita: '#6fe0c8', 'tomas-tagay': '#ff6a7c', hoardencia: '#e8a45c', 'mayor-bulsa': '#8fd06a',
};
/** neutral glyph per category, used only when a skill id has no hand-painted icon */
const KIND: Record<string, IconDef> = {
  Attack: { body: swoosh(30, 34, 22, -80, 40, 6) + hit(42, 30, 1.2) },
  Defense: { body: wedge() + T('M22 28 32 38 42 28', 'hot', 4) },
  Movement: { body: arrow(10, 32, 54, 32, 'hot', 5) },
  Special: { body: star(32, 32, 10, 22, 8, 'hot') + C(32, 32, 7, 'c1') + spark(50, 12) },
  Super: { body: star(32, 32, 13, 27, 12, 'hot') + C(32, 32, 12, 'c1') + C(32, 32, 6, 'paper') },
  Control: { body: R(22, 14, 8, 36, 'paper', 2) + R(35, 14, 8, 36, 'paper', 2) },
};
const NEUTRAL: IconDef = { body: C(32, 32, 16, 'c1') + P('M26 32H38', 'paper', 'fill="none" stroke-width="3"') + H('M24 26Q27 22 31 21') };

export const hasIcon = (fighter: string, skill: string) => !!SETS[fighter]?.[skill];
/** never throws: unknown ids get a neutral glyph for the skill's category */
export function iconFor(fighter: string, skill: string): IconDef {
  const hit1 = SETS[fighter]?.[skill];
  if (hit1) return hit1;
  const cat = KITS[fighter]?.moves.find(m => m.id === skill)?.cat;
  return (cat && KIND[cat]) || NEUTRAL;
}
export const ICON_COUNT = Object.values(SETS).reduce((n, s) => n + Object.keys(s).length, 0);

/** Painted raster art (public/icons/<fighter>/<skill>.webp, 200px source, AI-generated: see PROVENANCE.md). Everything else is hand-built SVG. */
export const RASTER: Record<string, readonly string[]> = {};
/** Canva-generated Tomas paintings, parked: the owner chose a unified SVG tile system (see PROVENANCE.md). Files remain in public/icons. */
export const RASTER_PARKED: Record<string, readonly string[]> = { 'tomas-tagay': ['mid', 'guard', 'parry', 'bonus', 'karaoke', 'lastround', 'drink'] };
export const rasterSrc = (fighter: string, skill: string) => (RASTER[fighter]?.includes(skill) ? `/icons/${fighter}/${skill}.webp` : null);
/** Set status: 'final' sets are signed off; every set is PROVISIONAL until the owner approves the art direction. */
export const SET_STATUS: Record<string, 'final' | 'provisional'> = Object.fromEntries(Object.keys(SETS).map(k => [k, 'provisional']));

/** Tile colour family per fighter: [light silhouette, mid glow, dark corners, accent sparks] */
export const FAMILY: Record<string, [string, string, string, string]> = {
  'tomas-tagay': ['#c9fff3', '#27c4b8', '#04262c', '#ffb340'], promptita: ['#d9fbff', '#25c8e8', '#0a1840', '#ff3fd0'],
  hoardencia: ['#ffe9b0', '#d99a2b', '#3a1410', '#c0304c'], 'mayor-bulsa': ['#ffe9a8', '#c9962a', '#2a0c10', '#e0303a'],
  marites: ['#ffe3d6', '#e0687a', '#3a1022', '#ff9a3a'], 'boy-bakal': ['#fff0b8', '#e6a020', '#2a1a12', '#ff6a1f'],
  'lola-volta': ['#d6ecff', '#2a78f0', '#08143e', '#7fd9ff'], 'suga-roll': ['#fff0b0', '#e03a2a', '#2a0608', '#ffcc33'],
};
