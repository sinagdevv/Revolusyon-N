import type { FeedbackEvent } from './events';

/** one sound to play: the first of `id` and `alt` that exists is used */
export interface Cue { id: string; alt?: string[]; gain?: number; delay?: number; power?: number }
export interface Cues { sfx: Cue[]; /** dip the music: decibels, seconds held, seconds to come back */ duck?: { db: number; hold: number; release: number } }
const isHeavy = (e: FeedbackEvent) => !!(e.move?.heavy || e.move?.kind === 'super' || e.move?.style === 'slam');

/**
 * Which sounds a confirmed event deserves. Pure: the same event always gives the same cues.
 * One event, one sound. A blow is a recorded smack, with weight under it only when it is a big one; the people make the rest
 * (voice/grunts.ts). Nothing whooshes on the way to a hit: a swing is only heard when it misses, and turns, passives and
 * meters are shown on screen, not chimed.
 */
export function cuesFor(e: FeedbackEvent): Cues {
  if (e.note?.startsWith('fx.')) return { sfx: [{ id: e.note, power: e.power }] };   // a named one-off effect: exactly that sound
  const who = (i: number) => e.fighters[i] ?? '', A = who(e.a), B = who(e.b), m = e.move, sfx: Cue[] = [], out: Cues = { sfx };
  const sig = (): Cue | null => m ? { id: `m.${A}.${m.id}`, alt: m.kind === 'proj' || m.kind === 'cone' ? ['projectile.whoosh'] : m.kind === 'strike' ? [isHeavy(e) ? 'miss.heavy' : 'miss.light'] : [] } : null;
  switch (e.kind) {
    case 'committed': sfx.push({ id: 'ui.lock_in' }); break;
    case 'dash': if (m?.kind === 'move') sfx.push({ id: 'move.dash', gain: .3 }); break;   // rushing in to hit is silent: the hit is the sound
    case 'jump': sfx.push({ id: 'jump.takeoff', gain: .35 }); break;
    case 'windup': if (isHeavy(e)) sfx.push({ id: 'super.charge', gain: .4 }); break;
    case 'swing': { const s = sig(); if (s && m!.cat !== 'Attack') sfx.push({ ...s, alt: [], gain: .5 }); break; }   // punches and kicks speak for themselves; a special keeps its own sound
    case 'release': { const s = sig(); if (s) sfx.push({ ...s, gain: .6 }); break; }
    case 'superStart': { const s = sig(); sfx.push(s ? { ...s, alt: ['super.charge'], gain: .8 } : { id: 'super.charge', gain: .7 }); out.duck = { db: 9, hold: 2.4, release: .8 }; break; }   // the street goes quiet for a super
    case 'hit': {
      const pw = e.power, big = pw >= .7, soft = e.combo > 1 && pw < .6;
      sfx.push({ id: `hit.flesh.${big ? 'heavy' : pw >= .3 ? 'medium' : 'light'}`, alt: ['hit.medium'], gain: soft ? 1.1 : 1.7 });
      if (big) sfx.push({ id: 'hit.heavy', power: pw, gain: .7 }); else if (e.counter) sfx.push({ id: 'hit.counter', gain: .6 });
      if (big) out.duck = { db: 7, hold: .12, release: .45 }; else if (pw >= .45) out.duck = { db: 3.5, hold: .08, release: .3 };
      break;
    }
    case 'block': sfx.push({ id: isHeavy(e) ? 'block.heavy' : 'block.light', gain: .8 }); if (isHeavy(e)) out.duck = { db: 3, hold: .08, release: .3 }; break;
    case 'shield': sfx.push({ id: 'block.heavy', gain: .9 }); break;
    case 'parry': sfx.push({ id: 'parry', gain: .8 }); out.duck = { db: 4, hold: .1, release: .3 }; break;
    case 'dodge': sfx.push({ id: 'dodge', gain: .35 }); break;
    case 'miss': sfx.push({ id: isHeavy(e) ? 'miss.heavy' : 'miss.light', gain: .3 }); break;
    case 'clash': sfx.push({ id: 'clash' }); out.duck = { db: 5, hold: .1, release: .35 }; break;
    case 'burst': sfx.push({ id: 'burst' }); out.duck = { db: 8, hold: .2, release: .6 }; break;
    case 'armor': sfx.push({ id: 'armor' }); break;
    case 'cancel': sfx.push({ id: 'cancel' }); break;
    case 'hustle': sfx.push({ id: 'hustle', gain: .6 }); break;
    case 'trapSet': { const s = sig(); sfx.push(s ? { ...s, alt: ['trap.set'], gain: .6 } : { id: 'trap.set', gain: .6 }); break; }
    case 'trapTrigger': sfx.push({ id: 'trap.trigger' }); out.duck = { db: 3, hold: .08, release: .3 }; break;
    case 'boost': { const s = sig(); if (s) sfx.push({ ...s, gain: .6 }); break; }
    case 'generate': sfx.push({ id: 'f.promptita.generate', gain: .6 }); break;
    case 'heal': sfx.push({ id: 'heal', gain: .5 }); break;
    case 'typing': sfx.push({ id: 'f.promptita.typing', gain: .5 }); break;
    case 'glitch': sfx.push({ id: 'f.promptita.glitch_fail', alt: ['cancel'] }); break;
    case 'ground': if (e.power >= .7) { sfx.push({ id: 'ground.impact', power: e.power, gain: .7 }); out.duck = { db: 5, hold: .12, release: .4 }; } break;
    case 'wall': sfx.push({ id: 'hit.wall', gain: .7 }); out.duck = { db: 7, hold: .15, release: .5 }; break;
    case 'knockdown': sfx.push({ id: 'hit.knockdown' }); break;   // the cry comes from the voices (voice/grunts.ts)
    case 'passive': if (e.level === 'max') sfx.push({ id: `f.${A}.passive_max`, alt: ['passive.max'], gain: .5 }); break;
    case 'critical': sfx.push({ id: 'critical.in', gain: .6 }); break;
    case 'ko': sfx.push({ id: 'ko.final', power: 1 }); out.duck = { db: 14, hold: 1.2, release: 1 }; break;
    case 'doubleKo': sfx.push({ id: 'ko.double', power: 1 }); out.duck = { db: 14, hold: 1.3, release: 1 }; break;
  }
  return out;
}

/**
 * How hard the place around the fight should react. 0 nothing, 1 minor (a flicker, a sway), 2 heavy (the room visibly
 * shudders), 3 the finishing blow. Ordinary light hits do not move the room.
 */
export type Reaction = 0 | 1 | 2 | 3;
export function reactionLevel(e: FeedbackEvent): Reaction {
  switch (e.kind) {
    case 'ko': case 'doubleKo': return 3;
    case 'hit': return e.power >= .7 || e.move?.heavy || e.move?.kind === 'super' ? 2 : e.power >= .3 ? 1 : 0;
    case 'wall': case 'burst': case 'superStart': return 2;
    case 'ground': return e.power >= .6 ? 2 : 1;
    case 'clash': case 'armor': case 'trapTrigger': case 'parry': return 1;
    default: return 0;
  }
}
