import { audio, music } from '@/audio';
import { CRITICAL_HP } from '@/audio/logic';
import { cuesFor } from './cues';
import type { FeedbackBus, FeedbackEvent } from './events';

/** plays what an event deserves: the first recording of each cue that exists, and the dip in the music */
export function playCues(e: FeedbackEvent) {
  const q = cuesFor(e); if (q.duck) audio.duck(q.duck.db, q.duck.hold, q.duck.release);
  for (const c of q.sfx) audio.play([c.id, ...(c.alt ?? [])].find(i => audio.has(i)) ?? c.id, { gain: c.gain, delay: c.delay, power: c.power });
}

/**
 * Turns confirmed combat events into sound and music. Everything it reacts to is public: it sees that a player has locked
 * in, never what was chosen, and the music follows the phase of the turn rather than the content of anyone's pick.
 */
export class AudioFeedback {
  private off: () => void;
  /** `vsBot`: the player is seat 0 and wins or loses; otherwise (two players) every ending is a victory */
  constructor(bus: FeedbackBus, private vsBot: boolean) { this.off = bus.on(e => this.on(e)); }
  dispose() { this.off(); }

  private on(e: FeedbackEvent) {
    playCues(e);
    switch (e.kind) {
      case 'committed': break;
      case 'bothCommitted': music.set('locked', .15); break;
      case 'revealed': music.set('act', .25); break;
      case 'planStart': music.set('plan', .8); break;
      case 'critical': music.setHealth(CRITICAL_HP / 100); break;
      case 'ko': case 'doubleKo': music.set('over', .12); music.stinger('ko_break'); break;
      case 'finished': { const win = e.winner !== undefined && e.winner >= 0, mine = !this.vsBot || e.winner === 0; music.stinger(win && mine ? 'victory' : 'defeat'); break; }
    }
  }
}
