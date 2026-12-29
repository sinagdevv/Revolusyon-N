import type { FeedbackEvent } from './events';

/** one sound to play: the first of `id` and `alt` that exists is used */
export interface Cue { id: string; alt?: string[]; gain?: number; delay?: number; power?: number }
export interface Cues { sfx: Cue[]; /** dip the music: decibels, seconds held, seconds to come back */ duck?: { db: number; hold: number; release: number } }
const LAUNCHERS = new Set(['spin', 'late', 'slam']);
const isHeavy = (e: FeedbackEvent) => !!(e.move?.heavy || e.move?.kind === 'super' || e.move?.style === 'slam');

/**
 * Which sounds a confirmed event deserves. Pure: the same event always gives the same cues.
 * Frequently repeated sounds are layered from a generic family and the fighter's own material, so eight fighters share one
 * mix but never sound alike; later hits of a combo drop to a soft tick so a 9-hit string does not machine-gun.
 */
export function cuesFor(e: FeedbackEvent): Cues {
  if (e.note?.startsWith('fx.')) return { sfx: [{ id: e.note, power: e.power }] };   // a named one-off effect: exactly that sound
  const who = (i: number) => e.fighters[i] ?? '', A = who(e.a), B = who(e.b), m = e.move, sfx: Cue[] = [], out: Cues = { sfx };
  const sig = (): Cue | null => m ? { id: `m.${A}.${m.id}`, alt: m.kind === 'proj' || m.kind === 'cone' ? ['projectile.whoosh'] : m.kind === 'strike' ? [isHeavy(e) ? 'miss.heavy' : 'miss.light'] : [] } : null;
  switch (e.kind) {
    case 'committed': sfx.push({ id: 'ui.lock_in' }); break;
    case 'bothCommitted': sfx.push({ id: 'ui.both_locked' }); break;
    case 'revealed': sfx.push({ id: 'ui.turn_start', gain: .7 }); break;
    case 'dash': sfx.push({ id: e.air ? 'air.dash' : 'move.dash', gain: m && ['strike', 'grab', 'super'].includes(m.kind) ? .5 : 1 }); break;
    case 'jump': sfx.push({ id: 'jump.takeoff' }, { id: `f.${A}.jump`, gain: .7 }); break;
    case 'windup': sfx.push({ id: 'super.charge', gain: isHeavy(e) ? .9 : .6 }); break;
    case 'swing': { const s = sig(); if (s) sfx.push(s); sfx.push({ id: isHeavy(e) ? 'miss.heavy' : 'miss.light', gain: s ? .55 : .9 }); break; }
    case 'release': { const s = sig(); if (s) sfx.push(s); if (m?.kind === 'proj' || m?.kind === 'cone') sfx.push({ id: 'projectile.whoosh', gain: .8 }); break; }
    case 'superStart': { const s = sig(); sfx.push({ id: 'super.charge' }); if (s) sfx.push(s); out.duck = { db: 9, hold: 2.4, release: .8 }; break; }   // the street goes quiet for a super
    case 'hit': {
      const pw = e.power, big = pw >= .7, soft = e.combo > 1 && pw < .6, generic = soft ? 'hit.multi' : big ? 'hit.heavy' : pw >= .3 ? 'hit.medium' : 'hit.light';
      sfx.push({ id: generic, power: pw }, { id: `f.${A}.hit.${pw >= .5 ? 'heavy' : 'light'}`, gain: soft ? .45 : .85 });
      if (e.counter) sfx.push({ id: 'hit.counter', delay: .015 });
      if (m?.kind === 'grab' && !soft) sfx.push({ id: 'hit.grab', gain: .8 });
      if (m?.style && LAUNCHERS.has(m.style) && pw >= .6) sfx.push({ id: 'hit.launch', delay: .02, gain: .8 });
      if (big) out.duck = { db: 7, hold: .12, release: .45 }; else if (pw >= .45) out.duck = { db: 3.5, hold: .08, release: .3 };
      break;
    }
    case 'block': sfx.push({ id: isHeavy(e) ? 'block.heavy' : 'block.light' }, { id: `f.${B}.guard`, gain: .8 }); if (isHeavy(e)) out.duck = { db: 3, hold: .08, release: .3 }; break;
    case 'shield': sfx.push({ id: 'block.heavy', gain: .9 }); break;
    case 'parry': sfx.push({ id: 'parry' }, { id: `m.${B}.parry`, gain: .8 }); out.duck = { db: 4, hold: .1, release: .3 }; break;
    case 'dodge': sfx.push({ id: 'dodge' }, { id: `f.${B}.dodge`, gain: .8 }); break;
    case 'sidestep': sfx.push({ id: 'sidestep' }); break;
    case 'jumpOver': sfx.push({ id: 'jump.over' }); break;
    case 'miss': sfx.push({ id: isHeavy(e) ? 'miss.heavy' : 'miss.light', gain: .7 }); break;
    case 'clash': sfx.push({ id: 'clash' }); out.duck = { db: 5, hold: .1, release: .35 }; break;
    case 'burst': sfx.push({ id: 'burst' }); out.duck = { db: 8, hold: .2, release: .6 }; break;
    case 'armor': sfx.push({ id: 'armor' }); break;
    case 'cancel': sfx.push({ id: 'cancel' }); break;
    case 'hustle': sfx.push({ id: 'hustle' }, { id: 'resource.meter', gain: .6, delay: .08 }); break;
    case 'trapSet': { const s = sig(); sfx.push({ id: 'trap.set' }); if (s) sfx.push({ ...s, gain: .8 }); break; }
    case 'trapTrigger': sfx.push({ id: 'trap.trigger' }); out.duck = { db: 3, hold: .08, release: .3 }; break;
    case 'boost': { const s = sig(); if (s) sfx.push(s); sfx.push({ id: 'resource.meter', gain: .7, delay: .1 }); break; }
    case 'generate': sfx.push({ id: 'f.promptita.generate', alt: ['effect.apply'] }); break;
    case 'flourish': sfx.push({ id: 'effect.apply', gain: .5 }); break;
    case 'effect': sfx.push({ id: 'effect.apply' }); break;
    case 'heal': sfx.push({ id: 'heal' }); break;
    case 'typing': sfx.push({ id: 'f.promptita.typing', alt: ['effect.apply'] }); break;
    case 'glitch': sfx.push({ id: 'f.promptita.glitch_fail', alt: ['cancel'] }); break;
    case 'ground': sfx.push({ id: 'ground.impact', power: e.power }); if (e.power >= .7) sfx.push({ id: 'hit.slam', gain: .9, delay: .01 }); out.duck = { db: e.power >= .7 ? 8 : 4, hold: .15, release: .5 }; break;
    case 'wall': sfx.push({ id: 'hit.wall' }); out.duck = { db: 7, hold: .15, release: .5 }; break;
    case 'knockdown': sfx.push({ id: 'hit.knockdown' }, { id: `f.${A}.hurt`, gain: .8, delay: .05 }); break;
    case 'passive': {
      const f = A;
      if (e.level === 'gain') sfx.push({ id: `f.${f}.passive_${Math.min(3, Math.max(1, e.stack ?? 1))}`, alt: ['passive.gain'] });
      else if (e.level === 'max') sfx.push({ id: `f.${f}.passive_max`, alt: ['passive.max'] }, { id: 'passive.max', gain: .5 });
      else sfx.push({ id: `f.${f}.spend`, alt: ['passive.spend'] });
      break;
    }
    case 'critical': sfx.push({ id: 'critical.in' }); break;
    case 'ko': sfx.push({ id: 'ko.final', power: 1 }, { id: `f.${B}.hurt`, gain: .9, delay: .12 }); out.duck = { db: 14, hold: 1.2, release: 1 }; break;
    case 'doubleKo': sfx.push({ id: 'ko.double', power: 1 }); out.duck = { db: 14, hold: 1.3, release: 1 }; break;
    case 'finished': if (e.winner !== undefined && e.winner >= 0) sfx.push({ id: `f.${who(e.winner)}.win`, delay: .2 }); break;
    case 'planStart': break;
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
