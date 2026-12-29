import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bot } from '@/battle/rules/bot';
import { BAR, BARS, fresh, KITS, LAND, legal, move, OVERLAP, resolve, side, unit, why, X } from '@/battle/rules/rules';
import type { Choice, State } from '@/battle/rules/types';

/* The original FilPit rules, run as they are. Laundry Day is 38 on the design sheet, so it is set to that here too. */
const self: any = {}; new Function('self', readFileSync('tools/reference/filpit/rules.js', 'utf8'))(self); const OLD = self.FilPit; OLD.F.marites.by.laundry.dmg = 38;
const old = (w: string) => w === 'suga-roll' ? 'suga' : w, rng = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;
const plain = (S: any) => JSON.parse(JSON.stringify({ ...S, f: S.f.map((q: any) => ({ ...q, who: old(q.who) })) }));
function choice(S: State, i: number, r: () => number): Choice {
  const c: Choice = { id: '', ic: r() < .3, wc: r() < .3, fc: r() < .4, flip: r() < .2 }, L = legal(S, i, c.ic && S.f[i].hit && S.f[i].meter >= BAR ? { ic: true } : {}); c.id = L[Math.floor(r() * L.length)].id;
  if (r() < .5) c.di = unit(r() * 2 - 1, r() * 2 - 1); if (r() < .4) c.aim = unit((r() < .8 ? 1 : -1) * side(S, i), r() * 2 - 1); if (r() < .4) c.dist = r() * 4; return c;
}
const PAIRS = [['suga-roll', 'marites'], ['marites', 'suga-roll'], ['suga-roll', 'suga-roll'], ['marites', 'marites']];
describe('the ported rules', () => {
  for (const [a, b] of PAIRS) it(`play exactly like the original: ${a} against ${b}`, () => {
    const r = rng(a.length * 97 + b.length * 13 + 5), seen = new Set<string>(); let turns = 0, parted = 0;
    for (let g = 0; g < 260; g++) {
      let S = fresh(a, b, 1 + Math.floor(r() * 1e6)), O = OLD.fresh(old(a), old(b), S.seed - 1);
      for (let t = 0; t < 60 && !S.over; t++) {
        const c = [choice(S, 0, r), choice(S, 1, r)], T = resolve(S, c), Q = OLD.resolve(O, JSON.parse(JSON.stringify(c))); turns++;
        // The one deliberate divergence from FilPit: it let a leaper end the turn on top of the foe, the port sets it down LAND away. Allowed only there, only in one fighter's x; the original is then re-synced so later turns still compare exactly.
        if (Math.abs(Q.S.f[0].x - Q.S.f[1].x) < OVERLAP) { parted++; const moved = [0, 1].filter(i => T.S.f[i].x !== Q.S.f[i].x); expect(moved).toHaveLength(1); expect(Math.abs(T.S.f[0].x - T.S.f[1].x)).toBeGreaterThanOrEqual(LAND - 1e-9); Q.S.f[moved[0]].x = T.S.f[moved[0]].x; }
        expect(plain(T.S)).toEqual(plain(Q.S)); expect(T.beats.map(q => q.k)).toEqual(Q.beats.map((q: any) => q.k).filter((k: string) => k !== 'open')); expect(T.moved).toEqual(Q.moved); T.beats.forEach(q => seen.add(q.k));
        for (const [i, q] of T.beats.entries()) { const o = Q.beats[i + 1]; if (q.k === 'hit') { expect(q.dmg).toBe(o.dmg); expect(q.end[q.a]).toEqual(o.end[0]); expect(q.end[q.b]).toEqual(o.end[1]); } }
        S = T.S; O = Q.S;
      }
    }
    expect(turns).toBeGreaterThan(2000); expect(parted / turns, 'the divergence stays rare').toBeLessThan(.02); for (const k of ['hit', 'block', 'parry', 'dodge', 'side', 'jump', 'short', 'clash', 'burst', 'trap', 'armor', 'whiffs']) expect(seen, k).toContain(k);
  });
  it('never change the state they were given, and replay the same from the same choices', () => { const S = fresh('suga-roll', 'marites', 9), was = JSON.stringify(S), c = [{ id: 'mid' }, { id: 'guard' }]; const a = resolve(S, c), b = resolve(S, c); expect(JSON.stringify(S)).toBe(was); expect(a).toEqual(b); });
  it('stop what a fighter cannot do', () => { const S = fresh('suga-roll', 'marites'); expect(why(S, 0, 'jackpot')).toBe('Needs 2 bars'); expect(why(S, 0, 'burst')).toBe('Needs full Burst'); expect(why(S, 0, 'air')).toBe('Airborne only'); const T = resolve(S, [{ id: 'heavy' }, { id: 'wait' }]).S; expect(why(T, 0, 'heavy')).toMatch(/turn/); });
});
describe('each fighter', () => { for (const K of Object.values(KITS)) it(`${K.name} has a full, consistent move list`, () => {
  const ids = K.moves.map(m => m.id), n = (c: string) => K.moves.filter(m => m.cat === c).length; expect(new Set(ids).size).toBe(ids.length); expect([n('Defense'), n('Super'), n('Special'), n('Attack'), n('Movement')]).toEqual([6, 4, 4, 5, 7]);
  for (const id of ['guard', 'guardlo', 'dodge', 'burst', 'hustle', 'parry', 'bonus', 'ic', 'quick', 'mid', 'grab', 'heavy', 'late', 'wait', 'step', 'dash', 'back', 'side', 'jump', 'air', 'hold']) expect(ids).toContain(id);
  for (const m of K.moves) { if (['strike', 'grab', 'proj', 'cone', 'super'].includes(m.kind)) { expect(m.adv, m.id).toHaveLength(3); expect(m.range, m.id).toBeGreaterThan(1); expect(m.h, m.id).toBeTruthy(); expect(m.style, m.id).toBeTruthy(); expect(m.fr, m.id).toBeLessThan(30); } if (m.cat === 'Special') expect(m.lock, m.id).toBe(3); expect(m.info, m.id).toBeTruthy(); }
}); });
describe.concurrent('bots', () => {
  for (const [a, b] of PAIRS) it(`finish a match without an illegal move: ${a} against ${b}`, async () => {
    const r = rng(a.length + b.length * 7); let S = fresh(a, b, 3), n = 0; while (!S.over && n++ < 80) { const c = [bot(S, 0, 'normal', r), bot(S, 1, 'easy', r)]; c.forEach((q, i) => expect(why(S, i, q.id, q)).toBe('')); S = resolve(S, c).S; for (const f of S.f) { expect(Math.abs(f.x)).toBeLessThanOrEqual(X + 1e-9); expect(f.meter).toBeLessThanOrEqual(BAR * BARS); expect(f.hp).toBeGreaterThanOrEqual(0); } } expect(S.over).toBeGreaterThan(0);
  });
  it('hard beats easy most of the time', () => { const r = rng(77); let w = 0; for (let g = 0; g < 14; g++) { const me = g % 2; let S = fresh('suga-roll', 'marites', g + 1), n = 0; while (!S.over && n++ < 90) S = resolve(S, [0, 1].map(i => bot(S, i, i === me ? 'hard' : 'easy', r))).S; if (S.over === me + 1) w++; } expect(w).toBeGreaterThan(9); }, 40000);
});
void move;
