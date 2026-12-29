import type { Move } from '../rules/types';

/**
 * What the presentation announces once a combat result is confirmed. The rules have already decided everything by the time
 * any of these exist: they describe it, they never change it. Audio, environment, camera and HUD all listen to the same stream.
 */
export type FeedbackKind =
  | 'committed'      // one player locked a skill in. Carries the seat only: never what was chosen
  | 'bothCommitted'  // both are in: the turn is about to be revealed
  | 'revealed'       // the clash starts
  | 'planStart'      // back to planning
  | 'dash' | 'jump' // movement
  | 'windup'         // an attack or super gathers itself
  | 'swing'          // a physical attack leaves the fighter
  | 'release'        // a projectile, spray, wave, trap, boost or super is let go
  | 'superStart'     // a super begins
  | 'hit'            // contact: one per landed blow, `combo` counts them
  | 'block' | 'parry' | 'dodge' | 'sidestep' | 'jumpOver' | 'miss' | 'shield'
  | 'clash' | 'burst' | 'armor' | 'cancel' | 'hustle'
  | 'trapSet' | 'trapTrigger' | 'boost' | 'generate' | 'flourish'
  | 'ground' | 'wall' | 'knockdown'
  | 'passive'        // a passive stack was gained, filled, or spent
  | 'effect' | 'heal' // a lasting effect began, health came back
  | 'typing' | 'glitch' // Promptita's Generated skill is being typed, or was cut short by a hit
  | 'critical'       // a fighter is down to the last quarter of their health
  | 'ko' | 'doubleKo' | 'finished';

export interface Point { x: number; y: number; z: number }
export interface FeedbackEvent {
  kind: FeedbackKind;
  /** the turn it belongs to, and the beat of that turn (−1 for events that are not part of a beat) */
  turn: number; beat: number;
  /** who it is about, and the other side (−1 when it is about neither) */
  a: number; b: number;
  fighters: [string, string];
  /** the move that caused it, and the one it met */
  move?: Move; vs?: Move;
  /** 0 to 1 */
  power: number; dmg: number; combo: number;
  point?: Point; air?: boolean; counter?: boolean; heavy?: boolean;
  /** passive: 'gain' (stack rose to `stack`), 'max' (full), 'spend' (used) */
  level?: 'gain' | 'max' | 'spend'; stack?: number;
  /** finished: who won (0, 1) or −1 for a double K.O. */
  winner?: number; seat?: number;
  /** superStart: the film of the super is on, with its own sounds and music */
  film?: boolean;
  /** a name for the thing that happened, for the log */
  note?: string;
}

/** every event, in order of arrival, to any number of listeners. A repeat of the same one-per-beat event is dropped. */
export class FeedbackBus {
  private subs = new Set<(e: FeedbackEvent) => void>(); private seen = new Set<string>(); private recent: FeedbackEvent[] = [];
  /** events of these kinds happen once per beat, however many pieces of choreography announce them */
  static readonly ONCE = new Set<FeedbackKind>(['swing', 'release', 'windup', 'superStart', 'parry', 'dodge', 'sidestep', 'jumpOver', 'miss', 'burst', 'armor', 'cancel', 'hustle', 'trapSet', 'boost', 'generate']);
  on(fn: (e: FeedbackEvent) => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }
  emit(e: FeedbackEvent): boolean {
    if (FeedbackBus.ONCE.has(e.kind)) { const k = `${e.turn}:${e.beat}:${e.kind}:${e.a}`; if (this.seen.has(k)) return false; this.seen.add(k); }
    this.recent.push(e); if (this.recent.length > 400) this.recent.splice(0, 200);
    for (const f of this.subs) f(e); return true;
  }
  /** forget the dedupe memory (a replay plays the same turns again) */
  reset() { this.seen.clear(); }
  get log(): readonly FeedbackEvent[] { return this.recent; }
  clearLog() { this.recent = []; }
}
