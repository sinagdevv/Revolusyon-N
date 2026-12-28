import type { Cat, Choice, Effect, Move, State } from './types';
import { move, advOf, bail, BAR, canIC, canWC, has, isAttack, kit, legal, resolve, side, unit } from './rules';

export type Skill = 'easy' | 'normal' | 'hard';
/** how often it just does something, and how much its judgement wobbles */
const NERVE: Record<Skill, [number, number]> = { easy: [.5, 4.5], normal: [.18, 4.5], hard: [0, 1.6] };
const WEIGHT: Record<Cat, number> = { Attack: 3, Super: 4, Special: 2, Defense: 1.2, Movement: 1.2, Control: .4 };

/** what a fighter's passive steps and lasting effects are worth, in health. The first two fighters are judged on health and meter alone, as in FilPit */
const EFFECT: Record<Effect, number> = { overtime: 5, mecha: 5, twin: 4.5, smoke: .6, guard: 4, slow: -2.5, bound: -2, blind: -1.5, law: -4.5 };
function worth(S: State, i: number) { const f = S.f[i], p = kit(f.who).passive; let v = p === 'scatter' || p === 'rumor' ? 0 : p === 'tipsy' ? f.stack * .4 : f.stack * 1.1; for (const k in f.fx) v += EFFECT[k as Effect] * f.fx[k as Effect]!; if (f.typing) v += 6; if (S.traps.some(t => t.wall && t.own === i)) v += 2.5; return v; }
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
  const j = 1 - i, s = side(S, i), debts = Object.keys(S.f[i].locks).filter(k => bail(S, i, k)).sort((a, b) => move(S, i, b).dmg - move(S, i, a).dmg), mods = { pay: debts.length && (S.f[i].stack >= 3 || rnd() < .4) ? debts[0] : undefined, spend: S.f[i].stack > 0, ic: canIC(S, i) && S.f[i].meter >= 2 * BAR && rnd() < .8, wc: canWC(S, i) && rnd() < .7 }, mine = legal(S, i, mods).filter(q => q.id !== 'hold'), [slip, w0] = NERVE[level], wobble = w0 + (has(S.f[i], 'blind') ? 5 : 0);
  // smoke hides their locks, so anything could come
  let theirs = legal(has(S.f[j], 'smoke') ? hidden(S, j) : S, j); if (known) { const k = theirs.filter(q => q.cat === known); if (k.length) theirs = k; }
  const dress = (c: Choice): Choice => { const g = rnd() * 6.283, away = rnd() < .6; return { ...c, ...mods, fc: S.f[i].fc > 0, di: away ? unit(-s, rnd() * 1.6 - .6) : { x: Math.cos(g), y: Math.sin(g) } }; }, pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  if (rnd() < slip) { const c = mine.filter(q => q.kind !== 'hold' && q.kind !== 'burst'); return dress(c.length ? pick(ways(S, i, pick(c))) : { id: 'wait' }); }
  // with a second bar on the way it saves up for something bigger
  const best: [number, Choice][] = [];
  for (const q of mine) for (const c of ways(S, i, q)) {
    let v = 0, w = 0;
    for (const o of theirs) {
      const ids: Choice[] = []; ids[i] = { ...c, ...mods }; ids[j] = { id: o.id }; const T = resolve(S, ids).S, a = T.f[i], b = T.f[j];
      let z = (a.hp - S.f[i].hp) - (b.hp - S.f[j].hp) + (b.reel - a.reel) * 6 + (a.meter - S.f[i].meter) * .025 + advOf(T, i) * .18 + (a.burst - S.f[i].burst) * .03; z += worth(T, i) - worth(S, i) - worth(T, j) + worth(S, j); if (T.over === i + 1) z += 60; if (T.over === j + 1) z -= 60; const k = WEIGHT[o.cat]; v += z * k; w += k;
    }
    best.push([v / w + rnd() * wobble - (q.lock ? .8 : 0) + (isAttack(q) ? .2 : 0) - (q.bars === 1 && q.cat === 'Super' && S.f[i].meter >= 1.6 * BAR ? 3.5 : 0) + (q.bars! > 1 ? 1.5 : 0), c]);
  }
  const top = Math.max(...best.map(b => b[0])); return dress(pick(best.filter(b => b[0] > top - 1.5))[1]);
}

const hidden = (S: State, i: number): State => ({ ...S, f: S.f.map((f, k) => k === i ? { ...f, locks: {} } : f) as State['f'] });
