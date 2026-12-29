import { audio } from '@/audio';
import { playCues } from '@/battle/feedback/audio';
import type { FeedbackEvent, FeedbackKind } from '@/battle/feedback/events';
import type { Move } from '@/battle/rules/types';
import { voice } from '@/voice';
import { mv, type Mv } from './moves';
import type { Ev, Sim } from './sim';

/**
 * The sound of the real-time mode. It has no sounds or rules of its own: what happened is put in the words of the turn mode, and
 * the same rules answer (feedback/cues.ts for the blows, voice/grunts.ts for the people). A change there is heard in both modes.
 */
const say = (S: Sim, kind: FeedbackKind, a: number, x: Partial<FeedbackEvent> = {}): FeedbackEvent => ({ kind, turn: S.t, beat: 0, a, b: 1 - a, fighters: [S.f[0].who, S.f[1].who], power: 0, dmg: 0, combo: 0, ...x });
const WALK = { id: 'dash', kind: 'move' } as Move;

/** a blow, throw or trap leaves the fighter. Supers, boosts, parries and bursts were already announced when they began. */
export function thrown(S: Sim, i: 0 | 1, q: Mv): FeedbackEvent | null {
  switch (q.act) {
    case 'strike': case 'grab': return say(S, 'swing', i, { move: q.src });
    case 'proj': case 'cone': case 'wave': return say(S, 'release', i, { move: q.src });
    case 'trap': return say(S, 'trapSet', i, { move: q.src });
    default: return null;
  }
}
/** what happened in one frame, in the words of the turn mode. Null: seen, not heard. */
export function heard(e: Ev, S: Sim): FeedbackEvent | null {
  const q = 'mv' in e && e.mv ? mv(S.f[e.i].who, e.mv) : undefined, move = q?.src;
  switch (e.k) {
    case 'hit': return say(S, 'hit', e.i, { move, power: e.pw, dmg: e.dmg, combo: e.n, counter: e.counter });
    case 'block': return say(S, 'block', e.i, { move });
    case 'whiff': return say(S, 'miss', e.i, { move });
    case 'super': return say(S, q!.lvl >= 6 ? 'superStart' : 'windup', e.i, { move });
    case 'boost': return q!.lvl === 6 ? null : say(S, q!.act === 'taunt' ? 'hustle' : 'boost', e.i, { move });   // a super boost was heard when it began
    case 'dash': case 'hop': return say(S, 'dash', e.i, { move: WALK });
    case 'jump': return say(S, 'jump', e.i);
    case 'side': return say(S, 'sidestep', 1 - e.i);   // the turn mode names the attacker first
    case 'parry': return say(S, 'parry', 1 - e.i);
    case 'guarded': return say(S, 'shield', 1 - e.i);
    case 'tech': return say(S, 'clash', e.i);
    case 'burst': case 'cancel': case 'armor': return say(S, e.k, e.i);
    case 'bounce': return say(S, 'ground', e.i, { power: .8 });
    case 'splat': return say(S, 'wall', e.i);
    case 'down': return say(S, 'knockdown', e.i);
    case 'type': return say(S, 'typing', e.i);
    case 'warp': return say(S, 'glitch', e.i);
    case 'full': return say(S, 'passive', e.i, { level: 'max' });
    case 'ko': return S.over === 3 ? e.i === 0 ? say(S, 'doubleKo', -1, { b: -1 }) : null : say(S, 'ko', 1 - e.i);
    default: return null;
  }
}
/** somebody knocked out has already cried out: hitting the ground is only a thud */
const mute = (e: FeedbackEvent, S: Sim) => e.kind === 'knockdown' && S.f[e.a].hp <= 0;

function sound(e: FeedbackEvent | null, S: Sim) { if (!e) return; playCues(e); if (!mute(e, S)) voice.efforts(e); }
export const whoosh = (S: Sim, i: 0 | 1, q: Mv) => sound(thrown(S, i, q), S);
export function noise(e: Ev, S: Sim) { if (e.k === 'empty') audio.play('ui.error', { gain: .3 }); else sound(heard(e, S), S); }
