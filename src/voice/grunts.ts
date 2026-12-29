import type { FeedbackEvent } from '@/battle/feedback/events';

/** the wordless sounds of a fight: breath out on a punch, a yell on a big one, the wind knocked out of someone */
export type GruntKind = 'light' | 'heavy' | 'hurt' | 'fall';
export interface Grunt { /** 0 or 1: whose mouth */ seat: number; kind: GruntKind; gain: number; /** quiet for this long after the same person's last sound, ms */ rest: number }
/** one mouth each: what may cut off what. A blow stops a yell; a punch does not stop a cry of pain. */
export const RANK: Record<GruntKind, number> = { light: 1, heavy: 2, hurt: 3, fall: 4 };

const BIG = new Set(['super', 'grab', 'burst']);

/**
 * Who makes a sound for a confirmed event. Pure. Every move gets one from the fighter doing it and every blow one from the fighter
 * taking it; inside a long string the later blows leave room to breathe. While a film is on its own cast speaks, so only the victim is heard.
 */
export function gruntsFor(e: FeedbackEvent, film = false): Grunt[] {
  const m = e.move, a = e.a, b = e.b, g = (seat: number, kind: GruntKind, gain = 1, rest = 0): Grunt[] => seat === 0 || seat === 1 ? [{ seat, kind, gain, rest }] : [];
  const heavy = !!m && (m.heavy || BIG.has(m.kind) || m.style === 'slam');
  if (film && e.kind !== 'hit' && e.kind !== 'ko' && e.kind !== 'knockdown') return [];
  switch (e.kind) {
    case 'swing': case 'release': return g(a, heavy ? 'heavy' : 'light');
    case 'superStart': case 'burst': return g(a, 'heavy');
    case 'boost': case 'trapSet': return g(a, 'light', .8);
    case 'dash': return m && m.kind !== 'move' ? [] : g(a, 'light', .5, 260);   // rushing in to hit somebody: the blow has the sound
    case 'jump': return g(a, 'light', .6, 260);
    case 'dodge': case 'sidestep': case 'parry': return g(b, 'light', e.kind === 'parry' ? .9 : .6, 200);
    case 'block': return g(b, 'hurt', .5, 260);
    case 'hit': {
      if (e.combo <= 1) return g(b, 'hurt', e.power >= .3 ? 1 : .8);
      return [...g(b, 'hurt', .8, e.power >= .6 ? 0 : 700), ...(film ? [] : g(a, 'light', .75, 650))];
    }
    case 'knockdown': return g(a, 'fall');   // here `a` is the one who falls
    case 'ko': return g(b, 'fall');
    case 'doubleKo': return [...g(0, 'fall'), ...g(1, 'fall')];
    default: return [];
  }
}
