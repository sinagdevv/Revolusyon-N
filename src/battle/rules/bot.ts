import type { Cat, Choice, Move, State } from './types';
import { advOf, BAR, canIC, canWC, isAttack, legal, resolve, side, unit } from './rules';

export type Skill = 'easy' | 'normal' | 'hard';
/** how often it just does something, and how much its judgement wobbles */
const NERVE: Record<Skill, [number, number]> = { easy: [.5, 4.5], normal: [.18, 4.5], hard: [0, 1.6] };
const WEIGHT: Record<Cat, number> = { Attack: 3, Super: 4, Special: 2, Defense: 1.2, Movement: 1.2, Control: .4 };

/** the sensible ways to use a move */
function ways(S: State, i: number, q: Move): Choice[] {
  const s = side(S, i), o: Choice[] = [{ id: q.id }];
  if (q.aim === 'up') o.push({ id: q.id, aim: unit(s, .5) }, { id: q.id, aim: unit(-s, .6) });
  if (q.aim === 'any') o.push({ id: q.id, aim: unit(-s, .1) }, { id: q.id, aim: unit(s, -.7) });
  if (q.aim === 'shot' && S.f[1 - i].y < .9) o.push({ id: q.id, aim: unit(s, .5) });
  if (q.kind === 'move' && q.flip) o.push({ id: q.id, flip: true });
  return o;
}
/** Plays every move it has against everything you could do and takes one of the best. It never sees your choice; `known` is the category, when Marites has read it. */
export function bot(S: State, i: number, level: Skill, rnd: () => number, known?: Cat | null): Choice {
  const j = 1 - i, s = side(S, i), mods = { ic: canIC(S, i) && S.f[i].meter >= 2 * BAR && rnd() < .8, wc: canWC(S, i) && rnd() < .7 }, mine = legal(S, i, mods).filter(q => q.id !== 'hold'), [slip, wobble] = NERVE[level];
  let theirs = legal(S, j); if (known) { const k = theirs.filter(q => q.cat === known); if (k.length) theirs = k; }
  const dress = (c: Choice): Choice => { const g = rnd() * 6.283, away = rnd() < .6; return { ...c, ...mods, fc: S.f[i].fc > 0, di: away ? unit(-s, rnd() * 1.6 - .6) : { x: Math.cos(g), y: Math.sin(g) } }; }, pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  if (rnd() < slip) { const c = mine.filter(q => q.kind !== 'hold' && q.kind !== 'burst'); return dress(c.length ? pick(ways(S, i, pick(c))) : { id: 'wait' }); }
  const best: [number, Choice][] = [];
  for (const q of mine) for (const c of ways(S, i, q)) {
    let v = 0, w = 0;
    for (const o of theirs) {
      const ids: Choice[] = []; ids[i] = { ...c, ...mods }; ids[j] = { id: o.id }; const T = resolve(S, ids).S, a = T.f[i], b = T.f[j];
      let z = (a.hp - S.f[i].hp) - (b.hp - S.f[j].hp) + (b.reel - a.reel) * 6 + (a.meter - S.f[i].meter) * .025 + advOf(T, i) * .18 + (a.burst - S.f[i].burst) * .03; if (T.over === i + 1) z += 60; if (T.over === j + 1) z -= 60; const k = WEIGHT[o.cat]; v += z * k; w += k;
    }
    best.push([v / w + rnd() * wobble - (q.lock ? .8 : 0) + (isAttack(q) ? .2 : 0), c]);
  }
  const top = Math.max(...best.map(b => b[0])); return dress(pick(best.filter(b => b[0] > top - 1.5))[1]);
}
