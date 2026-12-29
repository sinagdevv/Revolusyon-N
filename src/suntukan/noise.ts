import { audio } from '@/audio';
import { mv, type Mv } from './moves';
import type { Ev, Sim } from './sim';

/** the first of these that has a recording */
const say = (ids: string[], gain = 1, delay = 0, power?: number) => { const id = ids.find(i => audio.has(i)); if (id) audio.play(id, { gain, delay, power }); };
/** the sound of a blow on its way, with the fighter's own on top */
export function whoosh(who: string, q: Mv) { const big = q.lvl >= 3; say([`m.${who}.${q.src.id}`], .8); say([big ? 'miss.heavy' : 'miss.light'], .6); if (['proj', 'cone', 'wave'].includes(q.act)) say(['projectile.whoosh'], .8); }
/** Plays the same recordings as the turn mode, from what happens in real time. */
export function noise(e: Ev, S: Sim) {
  const who = S.f[e.i].who;
  switch (e.k) {
    case 'hit': { const p = e.pw, big = p >= .7, soft = e.n > 1 && p < .6, q = mv(who, e.mv); say([soft ? 'hit.multi' : big ? 'hit.heavy' : p >= .3 ? 'hit.medium' : 'hit.light'], 1, 0, p); say([`f.${who}.hit.${p >= .5 ? 'heavy' : 'light'}`], soft ? .45 : .85); if (e.counter) say(['hit.counter'], 1, .015); if (q.launch && p >= .3) say(['hit.launch'], .7, .02); if (big) audio.duck(7, .12, .45); break; }
    case 'block': say([e.pw >= .5 ? 'block.heavy' : 'block.light']); say([`f.${S.f[e.v].who}.guard`], .7); break;
    case 'super': say(['super.charge'], .9); if (mv(who, e.mv!).lvl >= 6) { say([`m.${who}.${mv(who, e.mv!).src.id}`]); audio.duck(9, 1.4, .8); } break;
    case 'dash': case 'hop': say(['move.dash'], .7); break; case 'side': say(['sidestep']); break; case 'jump': say(['jump.takeoff']); say([`f.${who}.jump`], .6); break;
    case 'down': say(['hit.knockdown'], .8); break; case 'bounce': say(['ground.impact'], 1, 0, .8); break; case 'splat': say(['hit.wall']); break;
    case 'parry': say(['parry']); audio.duck(4, .1, .3); break; case 'tech': say(['clash']); break; case 'cancel': say(['cancel']); break; case 'burst': say(['burst']); audio.duck(8, .2, .6); break;
    case 'boost': if (e.mv === 'hustle') say(['hustle']); else say([`m.${who}.${e.mv}`]); say(['resource.meter'], .6, .08); break; case 'warp': say(['f.promptita.glitch_fail', 'cancel']); break; case 'type': say(['f.promptita.typing', 'effect.apply']); break;
    case 'armor': say(['armor']); break; case 'guarded': say(['block.heavy']); break; case 'full': say([`f.${who}.passive_max`, 'passive.max']); break; case 'empty': say(['ui.error'], .5); break;
    case 'spawn': if (e.ent.k === 'trap' || e.ent.k === 'wall') say(['trap.set']); break; case 'ko': say(['ko.final'], 1, 0, 1); say([`f.${who}.hurt`], .9, .12); audio.duck(14, 1.2, 1); break;
  }
}
