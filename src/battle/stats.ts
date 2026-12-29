import type { State, Turn } from './rules/types';
import { tally } from './rules/tally';

/** What the results screen shows about a finished (or running) match. Index 0 and 1 are the two seats. */
export interface MatchStats {
  /** hit points of damage each seat dealt */ damageDealt: [number, number];
  /** blows each seat landed */ hitsLanded: [number, number];
  /** most blows one seat landed inside a single turn */ maxCombo: [number, number];
  /** wall-clock seconds from the first turn to the knockout (to now while the match is still on) */ durationSec: number;
  /** the winner finished on full health */ perfect: boolean;
}

/** Pure: built from the turns played so far, the final state (null while unknown) and the elapsed seconds. */
export function matchStats(turns: (Turn & { from?: State })[], S: State | null, durationSec: number): MatchStats {
  const all = tally(turns), best: [number, number] = [0, 0];
  for (const R of turns) { const t = tally([R]); best[0] = Math.max(best[0], t[0].blows); best[1] = Math.max(best[1], t[1].blows); }
  const win = S && (S.over === 1 || S.over === 2) ? S.over - 1 : -1, start = turns[0]?.from?.f;
  return { damageDealt: [all[0].damage, all[1].damage], hitsLanded: [all[0].blows, all[1].blows], maxCombo: best, durationSec: Math.max(0, +durationSec.toFixed(1)), perfect: win >= 0 && !!start && S!.f[win].hp >= start[win].hp };
}
