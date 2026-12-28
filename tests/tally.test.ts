import { expect, it } from 'vitest';
import { bot } from '@/battle/rules/bot';
import { fresh, resolve } from '@/battle/rules/rules';
import { tally } from '@/battle/rules/tally';
import type { Turn } from '@/battle/rules/types';

it('the match summary accounts for all the health that was lost', () => {
  let s = 41; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let g = 0; g < 8; g++) {
    let S = fresh('suga-roll', 'marites', g + 1), n = 0; const T: Turn[] = [], cost = [0, 0];
    while (!S.over && n++ < 80) { const q = resolve(S, [bot(S, 0, 'normal', r), bot(S, 1, 'easy', r)]); q.mv.forEach((m, i) => { cost[i] += m.cost ?? 0; }); T.push(q); S = q.S; }
    const t = tally(T); [0, 1].forEach(i => { const lost = 100 - S.f[i].hp - cost[i], dealt = t[1 - i].damage; expect(dealt).toBeGreaterThanOrEqual(lost); if (S.f[i].hp > 1) expect(dealt).toBe(lost); expect(t[i].bestDmg).toBeLessThanOrEqual(t[i].damage); });
  }
});
