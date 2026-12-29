import { HP, type Cmd, type Mv } from './moves';
import { Pilot, type Step } from './pilot';
import { KEY, fresh, step, type Sim } from './sim';

export interface Combo { name: string; steps: Step[] }
const c = (name: string, steps: string): Combo => ({ name, steps: steps.split(' ') as Step[] });
/** Combos that really connect: `tests/suntukan.test.ts` plays each one against someone who blocks as soon as they can. */
export const COMBOS: Record<string, Combo[]> = {
  'suga-roll': [c('Unang Taya', 'L L 2L H'), c('Double Down', '2L H S'), c('Naka-Trap', 'H 2S 6H'), c('Payout', 'L L 6U'), c('Talo Lahat', '2L H S U L 2L 6S')],
  marites: [c('Alam Mo Ba', 'L L 2L 6S'), c('May Part Two', '2L H 6S'), c('Madulas', 'H 2S 6H'), c('Kalat Na', 'L L 6U'), c('Nag-Viral', '2L H U L 2L 6S')],
  'boy-bakal': [c('Site Inspection', 'L L 2L H'), c('Night Shift', '2L H S'), c('Rush Job', 'H L 2S'), c('Condemned', 'L L 2U'), c('Double Pay', '2L H S U L 2L 2S')],
  'lola-volta': [c('Beep Beep', 'L L 2L H'), c('Grounded', '2S H 6S'), c('No Parking', '2L H 2L 6H S'), c('Low Batt', 'L L 6U'), c('Full Charge', '2L 6H U 2L H L L L 6S')],
  promptita: [c('Quick Prompt', 'L L 2L H'), c('Auto-Complete', 'S 2L 6H'), c('Nine Lives', 'S H 6H'), c('Final Render', 'L L 2U'), c('Infinite Scroll', '2L 6H U 2L H L L L L')],
  'tomas-tagay': [c('Isang Shot', 'L L 2L H'), c('Pulutan', '2L H S'), c('Dalawang Bote', '2L 2L H 6S'), c('Videoke', 'L L 6U'), c('Last Na Talaga', '2L 2L H S U L L L 6S')],
  hoardencia: [c('Window Shopping', 'L L 2L H'), c('Checkout', '2L H S'), c('Buy One, Take One', '2S H S'), c('Nagkaubusan', 'L L 6U'), c('Clearance Sale', '2L H S U L 2L 6S')],
  'mayor-bulsa': [c('Photo Op', 'L L 2L H'), c('Grand Opening', '2L H 6S'), c('Under the Table', 'H L 6S'), c('Pirmado Na', 'L L 2U'), c('Landslide', '2L H 6S U L 2L S')],
};
/** the scene of a demonstration: the attacker close to a partner who stands still, then tries to block */
export function stageFor(who: string, foe: string, gap = 1.2): Sim { const S = fresh(who, foe); S.free = true; S.f[0].meter = 300; S.f[0].burst = 100; S.f[0].x = -gap / 2; S.f[1].x = gap / 2; S.f[0].dealt = 14; return S; }
/** how far apart the two should stand to show a move */
export const gapFor = (cmd: Cmd, q: Mv) => cmd[0] === 'j' ? 2.9 : q.act === 'trap' ? (q.src.neg ? 1.1 : 1.65) : ['proj', 'wave', 'gen'].includes(q.act) ? 3.6 : ['boost', 'taunt'].includes(q.act) ? 2.6 : 1.3;
export interface Score { hits: number; damage: number; clean: boolean; frames: number }
const scores = new Map<string, Score>();
/** plays a script without a picture. clean: every blow joined up, and nothing was blocked */
export function score(who: string, steps: Step[], foe = 'suga-roll'): Score {
  const key = who + foe + steps.join(' '), old = scores.get(key); if (old) return old; const S = stageFor(who, foe), p = new Pilot(0, steps, 90), out: Score = { hits: 0, damage: 0, clean: true, frames: 0 }; let after = 0;
  for (let t = 0; t < 1200 && after < 130; t++) { for (const e of step(S, [p.tick(S), out.hits ? KEY.right : 0])) { if (e.k === 'hit' && e.i === 0) { if (e.n <= out.hits) out.clean = false; out.hits = Math.max(out.hits, e.n); out.damage = S.f[1].taken; out.frames = t; } if (e.k === 'block' && e.i === 0) out.clean = false; } if (p.done || p.lost) after++; }
  out.clean &&= !p.lost; scores.set(key, out); return out;
}
export const share = (damage: number) => Math.round(damage / HP * 100);
