import { audio, music } from '@/audio';
import { CRITICAL_HP } from '@/audio/logic';
import { cuesFor, type Cue } from './cues';
import type { FeedbackBus, FeedbackEvent } from './events';

/**
 * Turns confirmed combat events into sound and music. Everything it reacts to is public: it sees that a player has locked
 * in, never what was chosen, and the music follows the phase of the turn rather than the content of anyone's pick.
 */
export class AudioFeedback {
  private off: () => void; private last = 'plan';
  /** `vsBot`: the player is seat 0 and wins or loses; otherwise (two players) every ending is a victory */
  constructor(bus: FeedbackBus, private vsBot: boolean) { this.off = bus.on(e => this.on(e)); }
  dispose() { this.off(); }

  private play(c: Cue) {
    const id = [c.id, ...(c.alt ?? [])].find(i => audio.has(i)) ?? c.id;
    audio.play(id, { gain: c.gain, delay: c.delay, power: c.power });
  }
  private on(e: FeedbackEvent) {
    const q = cuesFor(e); for (const c of q.sfx) this.play(c); if (q.duck) audio.duck(q.duck.db, q.duck.hold, q.duck.release);
    switch (e.kind) {
      case 'committed': break;
      case 'bothCommitted': music.set('locked', .15); music.stinger('lock_tension', { grid: 4 }); this.last = 'locked'; break;
      case 'revealed': music.set('act', .25); this.last = 'act'; break;
      case 'planStart': if (this.last === 'act') music.stinger('return_plan', { gain: .8 }); music.set('plan', .8); this.last = 'plan'; break;
      case 'critical': music.setHealth(CRITICAL_HP / 100); music.stinger('critical_in', { gain: .9 }); break;
      case 'ko': case 'doubleKo': music.set('over', .12); music.stinger('ko_break'); break;
      case 'finished': { const win = e.winner !== undefined && e.winner >= 0, mine = !this.vsBot || e.winner === 0; music.stinger(win && mine ? 'victory' : 'defeat'); break; }
    }
  }
}
