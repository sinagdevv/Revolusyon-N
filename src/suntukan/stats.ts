/** What the result screen shows about a finished Suntukan match. Read it with `stage.stats()`. Index 0 is player 1 (YOU), 1 is player 2 (BOT). */
export interface MatchStats {
  damageDealt: [number, number];
  hitsLanded: [number, number];
  /** longest combo, in hits */
  maxCombo: [number, number];
  /** the most life points taken by one combo */
  bestComboDamage: [number, number];
  durationSec: number;
  /** the winner took no damage all match */
  perfect: boolean;
}
export interface Tally { damage: number; hits: number; best: number; landed: number }
export const newTally = (): Tally => ({ damage: 0, hits: 0, best: 0, landed: 0 });
export const clearTally = (t: Tally) => { t.damage = t.hits = t.best = t.landed = 0; };
/** `won`: 0 or 1, or -1 / null while nobody has won */
export function matchStats(T: readonly [Tally, Tally], frames: number, won: number | null): MatchStats {
  return {
    damageDealt: [T[0].damage, T[1].damage], hitsLanded: [T[0].landed, T[1].landed], maxCombo: [T[0].hits, T[1].hits], bestComboDamage: [T[0].best, T[1].best],
    durationSec: Math.round(frames / 60), perfect: won === 0 || won === 1 ? T[1 - won].damage === 0 : false,
  };
}
