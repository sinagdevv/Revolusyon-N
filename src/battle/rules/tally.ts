import type { State, Turn } from './types';

/** turns actually fought: `State.turn` is the one about to be played, so a finished match is one behind it */
export const turnsPlayed = (S: State) => Math.max(0, S.turn - 1);

export interface Tally { damage: number; blows: number; /** the hardest hit; '' when nothing landed */ best: string; bestDmg: number }
/** what each side did over a whole match, from its turns */
export function tally(turns: Turn[]): [Tally, Tally] {
  const T = [0, 1].map(() => ({ damage: 0, blows: 0, best: '', bestDmg: 0 })) as [Tally, Tally];
  const add = (i: number, d: number, name: string) => { if (d <= 0) return; const t = T[i]; t.damage += d; t.blows++; if (d > t.bestDmg) { t.bestDmg = d; t.best = name; } };
  for (const R of turns) for (const b of R.beats) {
    if (b.k === 'clash') [0, 1].forEach(i => add(i, 4, R.mv[i].name));
    else if (b.k === 'armor') add(b.b, b.dmg, b.m.name);   // a blow taken on the way in: the other side dealt it
    else add(b.a, b.dmg, b.m.name);
  }
  return T;
}
