/**
 * The skills every fighter shares, drawn from that fighter's own head accessory and props.
 * Each fighter file hands in its gear; the layout (what the picture means) is identical so the menu reads the same everywhere.
 */
import type { IconDef } from './types';
import { C, P, R, H, T, L, at, man, arrow, speed, ground, ghost, wedge, star, spark, swoosh, hit, type Pose } from './parts';

export interface Gear {
  /** head accessory (hair, hat), head coordinates */
  acc: string;
  /** prop used to guard, centred at 0,0 inside +-18 */
  guard: string;
  /** a small iconic prop (drawn at hand/corner) */
  mini: string;
  /** optional replacement for the Dash picture */
  dash?: string;
  /** optional lean for sway */
  sway?: number;
}
const def = (body: string): IconDef => ({ body });
const bar = (v: number) => R(8, 56, 48, 5, 'ink', 2.2, 'stroke-width="2"') + R(9.5, 57.5, 45 * v, 2.2, 'hot', 1, 'stroke-width="0"');
const chev = (y: number, up: boolean) => T(up ? `M22 ${y + 5}L32 ${y}L42 ${y + 5}` : `M22 ${y}L32 ${y + 5}L42 ${y}`, 'hot', 4);

export const parryOf = (prop: string): IconDef => def(
  swoosh(30, 34, 25, -70, 30, 5, 'hot') + at(prop, 28, 36, 1.15, -18) + hit(48, 14, 1.05) + spark(12, 14, 1.2));

export function common(g: Gear): Record<string, IconDef> {
  const pose = (p: Pose): string => man({ acc: g.acc, ...p, lean: (p.lean ?? 0) + (g.sway ?? 0) });
  return {
    guard: def(wedge() + at(g.guard, 32, 31, 1.2) + chev(3, false)),
    guardlo: def(wedge() + at(g.guard, 32, 34, 1.2) + chev(55, true)),
    dodge: def(ghost(at(pose({ legs: 'wide' }), 32, 33, 0.9), -12, 0.32) + at(pose({ lean: -16, legs: 'walk', arms: 'rear' }), 38, 33, 0.9) + speed([[6, 22, 18, 22], [4, 30, 15, 30], [6, 38, 17, 38]])),
    burst: def(star(32, 32, 15, 29, 12, 'hot') + C(32, 32, 14, 'c1') + C(32, 32, 7, 'paper', 'stroke-width="2"') + H('M22 26Q24 21 29 20', 2.2) + spark(14, 12, 1.2) + spark(52, 50, 1.2)),
    hustle: def(at(pose({ arms: 'up', held: at(g.mini, 0, -6, 0.5) }), 32, 31, 0.8) + spark(10, 14, 1.4, 'hot') + spark(54, 10, 1.1) + spark(52, 40, 1) + bar(0.7)),
    ic: def(P('M8 52L50 8L56 14L14 58Z', 'hot', 'stroke-width="2.4"') + H('M14 50L48 14', 1.8) + at(g.mini, 32, 32, 1.05) + spark(52, 48, 1.3) + spark(12, 14, 1.2)),
    wait: def(ground() + at(pose({}), 32, 30, 0.92) + C(49, 18, 2, 'paper', 'stroke-width="1.6"') + C(54, 18, 2, 'paper', 'stroke-width="1.6"') + C(59, 18, 2, 'paper', 'stroke-width="1.6"')),
    step: def(ground() + at(pose({ legs: 'walk', arms: 'fwd', lean: 6 }), 30, 28, 0.88) + arrow(34, 58, 56, 58, 'hot', 3.4)),
    dash: def(g.dash ?? (ground() + speed([[3, 20, 17, 20], [1, 30, 14, 30], [4, 40, 16, 40]]) + at(pose({ legs: 'run', arms: 'swing', lean: 20 }), 36, 29, 0.9) + arrow(30, 58, 58, 58, 'hot', 4))),
    back: def(ground() + at(pose({ legs: 'walk', arms: 'rear', lean: -12 }), 34, 28, 0.88) + arrow(30, 58, 8, 58, 'hot', 3.4)),
    side: def(ghost(at(pose({}), 32, 30, 0.86), -13, 0.3) + at(pose({ legs: 'wide', lean: 6 }), 38, 30, 0.86) + arrow(24, 58, 6, 58, 'hot', 3) + arrow(34, 58, 56, 58, 'hot', 3) + ground()),
    jump: def(ground(32, 57, 12) + at(pose({ legs: 'air', arms: 'up' }), 32, 26, 0.84) + arrow(54, 54, 54, 28, 'hot', 3.6) + speed([[8, 40, 8, 52], [14, 44, 14, 54]])),
    air: def(at(pose({ legs: 'air', arms: 'wide', lean: 14 }), 29, 33, 0.7) + arrow(46, 31, 60, 31, 'hot', 3.2) + arrow(44, 20, 55, 9, 'hot', 3.2) + arrow(44, 43, 55, 54, 'hot', 3.2) + spark(10, 14, 1.1)),
    hold: def(`<circle cx="32" cy="32" r="22" fill="var(--ink)" fill-opacity=".28" stroke="var(--ink)" stroke-width="8"/><circle cx="32" cy="32" r="22" fill="none" stroke="var(--c1)" stroke-width="4"/>` + R(24, 20, 6, 24, 'paper', 1.5) + R(35, 20, 6, 24, 'paper', 1.5) + at(g.mini, 49, 49, 0.5) + H('M14 22Q17 15 24 12', 2)),
  };
}

export type Tpl = 'parry' | 'bonus' | 'swing' | 'jab' | 'grab' | 'slam' | 'late' | 'throw' | 'cone' | 'boost' | 'trap' | 'big';
const TPL: Record<Tpl, (p: string) => string> = {
  parry: p => parryOf(p).body,
  bonus: p => swoosh(30, 38, 24, -100, 10, 6) + at(p, 31, 34, 1.15, -30) + hit(50, 14, 1) + spark(10, 14, 1.2),
  swing: p => swoosh(30, 40, 22, 10, 140, 6) + at(p, 34, 40, 1.1, -70) + hit(54, 40, 0.8),
  jab: p => speed([[2, 26, 16, 26], [0, 38, 12, 38]]) + at(p, 34, 32, 1.2, 0) + hit(54, 32, 0.9),
  grab: p => at(p, 30, 30, 1.1) + L('M8 52Q14 40 22 40', 5, 'paper') + L('M56 52Q50 40 42 40', 5, 'paper') + arrow(32, 58, 32, 46, 'hot', 3.2),
  slam: p => at(p, 32, 24, 1.15, 0) + arrow(54, 6, 54, 34, 'hot', 3.6) + hit(32, 54, 1.1) + speed([[8, 8, 8, 18], [16, 4, 16, 14]]),
  late: p => at(p, 40, 32, 1.1, 10) + swoosh(30, 36, 22, -100, -20, 4, 'hot') + C(10, 12, 2, 'paper', 'stroke-width="1.4"') + C(16, 8, 2.6, 'paper', 'stroke-width="1.4"') + C(23, 6, 3.2, 'paper', 'stroke-width="1.4"'),
  throw: p => speed([[2, 22, 20, 18], [0, 34, 17, 31]]) + swoosh(30, 38, 26, -140, -60, 4, 'hot') + at(p, 40, 28, 1.05, 40) + spark(56, 52, 1.1),
  cone: p => at(p, 18, 34, 1.0) + P('M30 30 60 10V54Z', 'hot', 'fill-opacity=".35" stroke-width="2"') + spark(44, 22, 1.1) + spark(46, 40, 1) + spark(56, 32, 0.9),
  boost: p => at(p, 30, 34, 1.2) + P('M0-7V7M-7 0H7', 'hot', 'fill="none" stroke-width="5"').replace('<path', '<path transform="translate(52 14)"') + spark(10, 14, 1.2),
  trap: p => ground(32, 52, 22) + at(p, 32, 34, 1.15) + spark(10, 40, 1.2, 'hot') + spark(54, 26, 1.1),
  big: p => star(32, 32, 16, 30, 14, 'hot') + at(p, 32, 32, 1.35) + spark(10, 10, 1.3) + spark(54, 54, 1.3),
};
/** build the fighter-specific moves from [skillId, template, prop] */
export const build = (rows: [string, Tpl, string][]): Record<string, IconDef> => Object.fromEntries(rows.map(([id, t, p]) => [id, def(TPL[t](p))]));
