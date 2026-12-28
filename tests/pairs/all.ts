import { expect, it } from 'vitest';
import { bot, type Skill } from '@/battle/rules/bot';
import { BAR, BARS, fresh, KITS, move, resolve, rng, why, X } from '@/battle/rules/rules';
import type { Beat } from '@/battle/rules/types';

/** One whole match between two bots, checking after every turn that nothing impossible happened. Returns the winner (0 or 1, .5 for a draw), the turns it took and the kinds of beats seen. */
export function match(a: string, b: string, seed: number, levels: [Skill, Skill] = ['normal', 'normal']) {
  const r = rng(seed), seen = new Set<Beat['k']>(); let S = fresh(a, b, seed), n = 0;
  while (!S.over && n++ < 90) {
    let c;
    if (S.f[0].know && !S.f[1].know) { const c1 = bot(S, 1, levels[1], r); c = [bot(S, 0, levels[0], r, move(S, 1, c1.id).cat), c1]; }
    else if (S.f[1].know && !S.f[0].know) { const c0 = bot(S, 0, levels[0], r); c = [c0, bot(S, 1, levels[1], r, move(S, 0, c0.id).cat)]; }
    else c = [bot(S, 0, levels[0], r), bot(S, 1, levels[1], r)];
    c.forEach((q, i) => { const w = why(S, i, q.id, q); if (w) throw Error(`${S.f[i].who} picked ${q.id}: ${w}`); }); const T = resolve(S, c); S = T.S; T.beats.forEach(q => seen.add(q.k));
    for (const f of S.f) {
      const bad = !Number.isFinite(f.x + f.y + f.hp + f.meter + f.stack + f.burst) || Math.abs(f.x) > X + 1e-9 || f.y < 0 || f.hp > 100 || f.meter < 0 || f.meter > BAR * BARS || f.stack < 0 || f.stack > 3 || f.burst < 0 || f.burst > 100 || Object.values(f.locks).some(l => l <= 0) || Object.values(f.fx ?? {}).some(l => l! <= 0);
      if (bad) throw Error(`impossible state after ${T.mv.map(m => m.id)}: ${JSON.stringify(f)}`);
    }
    if (S.f.every(f => f.y < .9) && Math.abs(S.f[0].x - S.f[1].x) < .3) throw Error(`standing inside each other after ${T.mv.map(m => m.id)}`);
    if (S.traps.length > 4 || S.traps.some(t => t.ttl <= 0)) throw Error('traps left over');
  }
  return { win: S.over === 1 ? 0 : S.over === 2 ? 1 : .5, turns: n, seen, over: S.over };
}
/** this fighter against everyone, itself included */
export const against = (who: string) => { for (const foe of Object.keys(KITS)) it(`${who} against ${foe} plays out without anything illegal`, () => { const m = match(who, foe, who.length * 31 + foe.length); expect(m.over).toBeGreaterThan(0); expect(m.turns).toBeGreaterThan(4); }); };
